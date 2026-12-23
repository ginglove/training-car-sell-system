import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq, or } from "drizzle-orm";
import { compare } from "bcryptjs";
import { encode } from "next-auth/jwt";
import { ALL_SESSION_COOKIES, AUTH_SECRET } from "@/lib/auth/session-token";
import { sandboxOTPHint, verifyMockOTP } from "@/lib/mock/otp";

/** Rejects the login and ends any earlier session in this browser. */
function loginFailed(code: string, message: string, status: number) {
  const res = NextResponse.json({ success: false, error: { code, message } }, { status });
  for (const name of ALL_SESSION_COOKIES) {
    res.cookies.set(name, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax", secure: name.startsWith("__Secure-") });
  }
  return res;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { identity, password, otp, mode = "password" } = body;

    if (!identity) {
      return NextResponse.json(
        { success: false, error: { code: "ERR_VALIDATION", message: "Vui lòng cung cấp Email hoặc Số điện thoại (identity)" } },
        { status: 400 }
      );
    }

    const [user] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, identity), eq(users.phone, identity)))
      .limit(1);

    if (!user || !user.isActive) {
      return loginFailed("ERR_UI_003", "Tài khoản không tồn tại hoặc đã bị vô hiệu hóa", 401);
    }

    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      return loginFailed("ERR_UI_004", "Tài khoản bị tạm khóa 30 phút do nhập sai quá 5 lần", 401);
    }

    if (mode === "otp") {
      if (!otp || !verifyMockOTP(otp)) {
        return loginFailed("ERR_UI_005", `Mã OTP không hợp lệ hoặc đã hết hạn${sandboxOTPHint()}`, 400);
      }
    } else {
      if (!password) {
        return NextResponse.json(
          { success: false, error: { code: "ERR_VALIDATION", message: "Vui lòng nhập mật khẩu" } },
          { status: 400 }
        );
      }

      const isValid = await compare(password, user.passwordHash);
      if (!isValid) {
        const attempts = (user.failedLoginAttempts || 0) + 1;
        await db
          .update(users)
          .set({
            failedLoginAttempts: attempts,
            lockedUntil: attempts >= 5 ? new Date(Date.now() + 30 * 60 * 1000) : null,
          })
          .where(eq(users.id, user.id));

        return loginFailed("ERR_UI_003", "Mật khẩu không chính xác", 401);
      }
    }

    // Reset failed login counter on success
    await db
      .update(users)
      .set({ failedLoginAttempts: 0, lockedUntil: null })
      .where(eq(users.id, user.id));

    const isProduction = process.env.NODE_ENV === "production";
    const salt = isProduction ? "__Secure-authjs.session-token" : "authjs.session-token";

    const sessionPayload = {
      sub: user.id,
      email: user.email,
      name: user.fullName,
      role: user.role,
      showroomId: user.showroomId,
      phone: user.phone,
    };

    const token = await encode({
      token: sessionPayload,
      secret: AUTH_SECRET,
      salt,
      maxAge: 24 * 60 * 60,
    });

    const res = NextResponse.json(
      {
        success: true,
        data: {
          message: "Đăng nhập thành công",
          token,
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            phone: user.phone,
            role: user.role,
            showroomId: user.showroomId,
          },
        },
      },
      { status: 200 }
    );

    // Set NextAuth session cookie for browser sessions
    const cookieOptions = {
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      secure: isProduction,
      maxAge: 24 * 60 * 60,
    };

    res.cookies.set("authjs.session-token", token, cookieOptions);
    res.cookies.set("next-auth.session-token", token, cookieOptions);

    return res;
  } catch (err: any) {
    console.error("Login API Error:", err);
    return NextResponse.json(
      { success: false, error: { code: "ERR_SERVER", message: err.message || "Lỗi máy chủ nội bộ" } },
      { status: 500 }
    );
  }
}
