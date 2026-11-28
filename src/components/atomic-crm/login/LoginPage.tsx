import { useEffect, useRef, useState } from "react";
import { Form, required, useLogin, useNotify, useTranslate } from "ra-core";
import type { SubmitHandler, FieldValues } from "react-hook-form";
import { useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/admin/text-input";
import { Notification } from "@/components/admin/notification";
import { useConfigurationContext } from "@/components/atomic-crm/root/ConfigurationContext.tsx";
import { SSOAuthButton } from "./SSOAuthButton";
import {
  DEMO_EMAIL,
  DEMO_PASSWORD,
} from "../providers/fakerest/dataGenerator/thaiItServices";
import {
  disableEmailPasswordAuthentication,
  googleWorkplaceDomain,
} from "./authConfig";

/**
 * Login page displayed when authentication is enabled and the user is not authenticated.
 *
 * Automatically shown when an unauthenticated user tries to access a protected route.
 * Handles login via authProvider.login() and displays error notifications on failure.
 *
 * @see {@link https://marmelab.com/shadcn-admin-kit/docs/loginpage LoginPage documentation}
 * @see {@link https://marmelab.com/shadcn-admin-kit/docs/security Security documentation}
 */
export const LoginPage = (props: { redirectTo?: string }) => {
  const { darkModeLogo, title } = useConfigurationContext();
  const { redirectTo } = props;
  const [loading, setLoading] = useState(false);
  const hasDisplayedRecoveryNotification = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();
  const login = useLogin();
  const notify = useNotify();
  const translate = useTranslate();

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const shouldNotify = searchParams.get("passwordRecoveryEmailSent") === "1";

    if (!shouldNotify || hasDisplayedRecoveryNotification.current) {
      return;
    }

    hasDisplayedRecoveryNotification.current = true;
    notify("crm.auth.recovery_email_sent", {
      type: "success",
      messageArgs: {
        _: "If you're a registered user, you should receive a password recovery email shortly.",
      },
    });

    searchParams.delete("passwordRecoveryEmailSent");
    const nextSearch = searchParams.toString();
    navigate(
      {
        pathname: location.pathname,
        search: nextSearch ? `?${nextSearch}` : "",
      },
      { replace: true },
    );
  }, [location.pathname, location.search, navigate, notify]);

  const handleSubmit: SubmitHandler<FieldValues> = (values) => {
    setLoading(true);
    login(values, redirectTo)
      .then(() => {
        setLoading(false);
      })
      .catch((error) => {
        setLoading(false);
        notify(
          typeof error === "string"
            ? error
            : typeof error === "undefined" || !error.message
              ? "ra.auth.sign_in_error"
              : error.message,
          {
            type: "error",
            messageArgs: {
              _:
                typeof error === "string"
                  ? error
                  : error && error.message
                    ? error.message
                    : undefined,
            },
          },
        );
      });
  };

  return (
    <div className="min-h-screen flex">
      <div className="relative grid w-full lg:grid-cols-2">
        <div className="relative hidden h-full flex-col p-10 text-white lg:flex">
          <div className="absolute inset-0 bg-gradient-to-br from-[#0b1d40] via-[#0f2a5c] to-[#1d4ed8]" />
          <div className="relative z-20 flex items-center gap-3 text-lg font-medium">
            <img className="h-10" src={darkModeLogo} alt={title} />
            <div className="flex flex-col leading-tight">
              <span className="text-xl font-semibold">ServiceFlow CRM</span>
              <span className="text-xs text-blue-200">by Limit Code Studio</span>
            </div>
          </div>
          <div className="relative z-20 mt-auto space-y-4">
            <h2 className="text-3xl font-semibold leading-snug">
              ระบบบริหารลูกค้าและงานขาย
              <br />
              สำหรับธุรกิจบริการด้าน IT
            </h2>
            <ul className="space-y-2 text-blue-100 text-sm">
              <li>• ติดตาม Deal ตั้งแต่ Lead ใหม่ จนถึงส่งมอบงาน (Onboarding)</li>
              <li>• มูลค่า Pipeline เป็นเงินบาท (฿) แยกตามประเภทบริการ</li>
              <li>• บันทึกการติดต่อ งานที่ต้องทำ และประวัติลูกค้าในที่เดียว</li>
            </ul>
            <p className="text-xs text-blue-200/80">
              © Limit Code Studio — Demo build. Based on the open-source Atomic
              CRM (MIT License).
            </p>
          </div>
        </div>
        <div className="flex flex-col justify-center w-full p-4 lg:p-8">
          <div className="w-full space-y-6 lg:mx-auto lg:w-[350px]">
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {translate("ra.auth.sign_in")}
              </h1>
              <p className="text-sm text-muted-foreground">
                ServiceFlow CRM — by Limit Code Studio
              </p>
            </div>
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
              <div className="font-semibold">DEMO — ข้อมูลสมมติ</div>
              <div>
                ข้อมูลทั้งหมดในระบบนี้เป็นข้อมูลสมมติเพื่อการสาธิตเท่านั้น
              </div>
              <div className="mt-1 font-mono text-xs">
                Email: {DEMO_EMAIL} · Password: {DEMO_PASSWORD}
              </div>
            </div>
            {disableEmailPasswordAuthentication ? null : (
              <Form
                className="space-y-8"
                onSubmit={handleSubmit}
                defaultValues={{ email: DEMO_EMAIL, password: DEMO_PASSWORD }}
              >
                <TextInput
                  label="ra.auth.email"
                  source="email"
                  type="email"
                  validate={required()}
                />
                <TextInput
                  label="ra.auth.password"
                  source="password"
                  type="password"
                  validate={required()}
                />
                <div className="flex flex-col gap-4">
                  <Button
                    type="submit"
                    className="cursor-pointer"
                    disabled={loading}
                  >
                    {translate("ra.auth.sign_in")}
                  </Button>
                </div>
              </Form>
            )}
            {googleWorkplaceDomain ? (
              <SSOAuthButton className="w-full" domain={googleWorkplaceDomain}>
                {translate("crm.auth.sign_in_google_workspace", {
                  _: "Sign in with Google Workplace",
                })}
              </SSOAuthButton>
            ) : null}
          </div>
        </div>
      </div>
      <Notification />
    </div>
  );
};
