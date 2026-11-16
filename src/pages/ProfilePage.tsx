import { QRCodeSVG } from "qrcode.react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import {
  changePassword,
  deleteAccount,
  joinEmployer,
  leaveEmployer,
  openBillingPortal,
  syncBillingSubscription,
  updateProfile,
} from "../auth/api";
import { formatDurationUntil, hasPaidSubscription } from "../billing/billingPeriod";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { JoinEmployerCode } from "../components/JoinEmployerCode";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { PageSeo } from "../components/PageSeo";
import { PasswordField } from "../components/PasswordField";
import { SubscriptionPeriodCard } from "../components/SubscriptionPeriodCard";
import { getApkDownloadUrl } from "../config";
import { formatLocalDateTime } from "../i18n/formatDateTime";
import { useLanguage } from "../i18n/LanguageContext";
import { useDashboardTour } from "../onboarding/DashboardTourProvider";

export default function ProfilePage() {
  const { t, language } = useLanguage();
  const locale =
    language === "ar" ? "ar" : language === "en" ? "en-GB" : "fr-FR";
  const { user, token, refreshUser, logout } = useAuth();
  const { startTour } = useDashboardTour();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? "");

  useEffect(() => {
    setName(user?.name ?? "");
  }, [user?.name]);

  const [nameStatus, setNameStatus] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameBusy, setNameBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [portalBusy, setPortalBusy] = useState(false);
  const [showSwitchCode, setShowSwitchCode] = useState(false);
  const [employerBusy, setEmployerBusy] = useState(false);
  const [employerError, setEmployerError] = useState<string | null>(null);
  const [employerStatus, setEmployerStatus] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const showPasswordForm = user?.can_change_password === true;
  const isEmployee = user?.account_role === "employee";
  const isEmployer = user?.account_role === "employer";
  const apkUrl = getApkDownloadUrl();


  useEffect(() => {
    if (!token || isEmployee || !hasPaidSubscription(user)) return;
    let cancelled = false;
    void (async () => {
      try {
        await syncBillingSubscription(token);
        if (!cancelled) {
          await refreshUser();
        }
      } catch {
        // Keep local profile if sync fails.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    token,
    isEmployee,
    user?.subscription_plan,
    user?.subscription_status,
    refreshUser,
  ]);

  const trialRemaining = useMemo(
    () =>
      formatDurationUntil(user?.trial_ends_at, {
        ended: t("profileTrialEnded"),
        days: (n) => t("profileTrialDays").replace("{n}", String(n)),
        hours: (n) => t("profileTrialHours").replace("{n}", String(n)),
        soon: t("profileTrialSoon"),
      }) ?? "—",
    [user?.trial_ends_at, t],
  );

  const trialDateLabel = useMemo(() => {
    if (!user?.trial_ends_at) return null;
    return formatLocalDateTime(user.trial_ends_at, locale, user.trial_ends_at);
  }, [user?.trial_ends_at, locale]);

  const isTrialing =
    user?.subscription_status === "trialing" ||
    (!user?.subscription_plan && Boolean(user?.trial_ends_at));

  const handleSaveName = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) return;
    setNameBusy(true);
    setNameError(null);
    setNameStatus(null);
    try {
      await updateProfile(token, name.trim());
      await refreshUser();
      setNameStatus(t("profileNameSaved"));
    } catch (err) {
      setNameError(err instanceof Error ? err.message : t("profileSaveError"));
    } finally {
      setNameBusy(false);
    }
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) return;
    setPasswordError(null);
    setPasswordStatus(null);
    if (newPassword.length < 8) {
      setPasswordError(t("profilePasswordTooShort"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t("profilePasswordMismatch"));
      return;
    }
    setPasswordBusy(true);
    try {
      await changePassword(token, currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordStatus(t("profilePasswordSaved"));
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : t("profileSaveError"),
      );
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleManageSubscription = async () => {
    if (!token) {
      navigate("/billing");
      return;
    }
    setPortalBusy(true);
    try {
      const url = await openBillingPortal(token);
      window.location.href = url;
    } catch {
      // No billing customer yet — fall back to plan picker.
      navigate("/billing");
    } finally {
      setPortalBusy(false);
    }
  };

  const handleSwitchEmployer = async (code: string) => {
    if (!token) return;
    setEmployerBusy(true);
    setEmployerError(null);
    setEmployerStatus(null);
    try {
      await joinEmployer(token, code);
      await refreshUser();
      setShowSwitchCode(false);
      setEmployerStatus(t("profileEmployerSwitched"));
    } catch (err) {
      setEmployerError(
        err instanceof Error ? err.message : t("joinCodeError"),
      );
    } finally {
      setEmployerBusy(false);
    }
  };

  const handleLeaveEmployer = async () => {
    if (!token) return;
    if (!window.confirm(t("profileLeaveEmployerConfirm"))) return;
    setEmployerBusy(true);
    setEmployerError(null);
    try {
      await leaveEmployer(token);
      await refreshUser();
      navigate("/choose-role", { replace: true });
    } catch (err) {
      setEmployerError(
        err instanceof Error ? err.message : t("profileLeaveEmployerError"),
      );
    } finally {
      setEmployerBusy(false);
    }
  };

  const handleDeleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (!token || !user) return;
    const expected = (user.name || "").trim();
    if (deleteName.trim() !== expected) {
      setDeleteError(t("profileDeleteMismatch"));
      return;
    }
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await deleteAccount(token, deleteName.trim());
      logout();
      navigate("/", { replace: true });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : t("profileDeleteError"));
      setDeleteBusy(false);
    }
  };

  return (
    <div className="app-page">
      <PageSeo
        title={t("seoProfileTitle")}
        description={t("seoProfileDescription")}
        path="/profile"
        noindex
      />
      <header className="sticky top-0 z-20 border-b border-outline-variant/40 bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <Breadcrumbs
              className="mb-1"
              items={[
                { label: t("breadcrumbHome"), to: "/" },
                { label: t("breadcrumbDashboard"), to: "/dashboard" },
                { label: t("breadcrumbProfile") },
              ]}
            />
            <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
              <Link to="/" className="hover:underline">
                {t("brandName")}
              </Link>
            </p>
            <h1 className="text-xl font-extrabold text-on-surface">
              {t("profileTitle")}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LanguageSwitcher variant="nav" />
            <Link to="/dashboard" className="app-btn-ghost text-xs">
              {t("profileBackDashboard")}
            </Link>
            <button
              type="button"
              onClick={logout}
              className="app-btn-ghost text-xs"
            >
              {t("logout")}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6">
        <section className="app-card p-5 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-on-surface-variant">
            {t("profileAccount")}
          </h2>
          <p className="app-muted mt-1 text-sm">{user?.email}</p>
          {user?.auth_provider === "google" ? (
            <p className="mt-2 text-xs font-medium text-secondary">
              {t("profileGoogleAccount")}
            </p>
          ) : null}

          <form
            onSubmit={(e) => void handleSaveName(e)}
            className="mt-4 space-y-3"
          >
            <label className="app-label">
              {t("profileName")}
              <input
                className="app-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </label>
            {nameError ? (
              <p className="text-sm text-red-600">{nameError}</p>
            ) : null}
            {nameStatus ? (
              <p className="text-sm text-secondary">{nameStatus}</p>
            ) : null}
            <button type="submit" className="app-btn-navy" disabled={nameBusy}>
              {nameBusy ? t("authLoading") : t("profileSaveName")}
            </button>
          </form>

          <div className="mt-8 space-y-3 border-t border-outline-variant/50 pt-6">
            <h3 className="text-sm font-bold text-on-surface">
              {t("profileTourTitle")}
            </h3>
            <p className="text-sm text-on-surface-variant">
              {t("profileTourHint")}
            </p>
            <button
              type="button"
              className="app-btn-ghost inline-flex items-center gap-2 text-sm"
              onClick={() => startTour()}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden>
                school
              </span>
              {t("profileTourRedo")}
            </button>
          </div>

          {showPasswordForm ? (
            <form
              onSubmit={(e) => void handleChangePassword(e)}
              className="mt-8 space-y-3 border-t border-outline-variant/50 pt-6"
              autoComplete="off"
            >
              <h3 className="text-sm font-bold text-on-surface">
                {t("profilePasswordTitle")}
              </h3>
              {/* Absorb browser autofill so it does not land on the current-password field. */}
              <div className="hidden" aria-hidden>
                <input type="text" name="username" autoComplete="username" tabIndex={-1} />
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  tabIndex={-1}
                />
              </div>
              <PasswordField
                label={t("profileCurrentPassword")}
                value={currentPassword}
                onChange={setCurrentPassword}
                name={`cm-verify-${user?.id ?? "pw"}`}
                autoComplete="one-time-code"
                typeOnly
                blockAutofill
                required
              />
              <PasswordField
                label={t("profileNewPassword")}
                value={newPassword}
                onChange={setNewPassword}
                name="new-password"
                autoComplete="new-password"
                required
              />
              <PasswordField
                label={t("profileConfirmPassword")}
                value={confirmPassword}
                onChange={setConfirmPassword}
                name="confirm-new-password"
                autoComplete="new-password"
                required
              />
              {passwordError ? (
                <p className="text-sm text-red-600">{passwordError}</p>
              ) : null}
              {passwordStatus ? (
                <p className="text-sm text-secondary">{passwordStatus}</p>
              ) : null}
              <button
                type="submit"
                className="app-btn-navy"
                disabled={passwordBusy}
              >
                {passwordBusy ? t("authLoading") : t("profileSavePassword")}
              </button>
            </form>
          ) : (
            <p className="mt-6 border-t border-outline-variant/50 pt-6 text-sm text-on-surface-variant">
              {t("profilePasswordGoogleOnly")}
            </p>
          )}
        </section>

        {isEmployee ? (
          <section className="app-card p-5 sm:p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-on-surface-variant">
              {t("profileEmployerSection")}
            </h2>
            <p className="mt-2 text-sm text-on-surface">
              {t("profileEmployerManagedBy").replace(
                "{name}",
                user?.employer_name || user?.employer_owner_email || "—",
              )}
            </p>
            {employerStatus ? (
              <p className="mt-2 text-sm text-secondary">{employerStatus}</p>
            ) : null}
            {employerError ? (
              <p className="mt-2 text-sm text-red-600">{employerError}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="app-btn-navy text-xs"
                disabled={employerBusy}
                onClick={() => {
                  setShowSwitchCode((v) => !v);
                  setEmployerError(null);
                }}
              >
                {t("profileSwitchEmployer")}
              </button>
              <button
                type="button"
                className="app-btn-ghost text-xs"
                disabled={employerBusy}
                onClick={() => void handleLeaveEmployer()}
              >
                {t("profileLeaveEmployer")}
              </button>
            </div>
            {showSwitchCode ? (
              <div className="mt-5 border-t border-outline-variant/50 pt-5">
                <JoinEmployerCode
                  onSubmit={handleSwitchEmployer}
                  submitting={employerBusy}
                  error={employerError}
                  submitLabel={t("profileSwitchEmployer")}
                />
              </div>
            ) : null}
          </section>
        ) : null}

        {!isEmployee ? (
          <section className="app-card p-5 sm:p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-on-surface-variant">
              {t("profileSubscription")}
            </h2>
            {isEmployer && user?.join_code ? (
              <p className="mt-2 text-sm text-on-surface-variant">
                {t("profileOwnerJoinCode")}:{" "}
                <span className="font-mono font-bold tracking-widest text-primary">
                  {user.join_code}
                </span>
              </p>
            ) : null}
            <div className="mt-3 space-y-2 text-sm">
              <p>
                <span className="text-on-surface-variant">
                  {t("billingCurrentPlan")}:{" "}
                </span>
                <span className="font-semibold text-on-surface">
                  {user?.subscription_plan ||
                    (isTrialing ? t("profilePlanTrial") : t("profilePlanNone"))}
                </span>
              </p>
              <p>
                <span className="text-on-surface-variant">
                  {t("profileStatus")}:{" "}
                </span>
                <span className="font-semibold text-on-surface">
                  {user?.subscription_status || "none"}
                </span>
              </p>
              {isTrialing ? (
                <div className="rounded-xl border border-tertiary/30 bg-tertiary-container/40 px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-on-tertiary-fixed">
                    {t("profileTrialRemaining")}
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-on-surface">
                    {trialRemaining}
                  </p>
                  {trialDateLabel ? (
                    <p className="mt-1 text-xs text-on-surface-variant">
                      {t("billingTrialActive")} {trialDateLabel}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            <SubscriptionPeriodCard user={user} className="mt-4" />
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleManageSubscription()}
                className="app-btn-orange px-4 py-2 text-xs"
                disabled={portalBusy}
              >
                {portalBusy ? t("authLoading") : t("billingManage")}
              </button>
              <Link to="/billing" className="app-btn-ghost text-xs">
                {t("profileViewPlans")}
              </Link>
            </div>
          </section>
        ) : null}

        <section className="app-card p-5 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-on-surface-variant">
            {t("profileAppQrTitle")}
          </h2>
          <p className="app-muted mt-1 text-sm">{t("profileAppQrHint")}</p>
          <div className="mt-5 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            <div className="flex h-44 w-44 items-center justify-center rounded-2xl border border-dashed border-outline-variant bg-surface-container-low p-3">
              <QRCodeSVG value={apkUrl} size={148} includeMargin />
            </div>
            <div className="flex-1 text-sm text-on-surface-variant">
              <p>{t("profileAppQrSupport")}</p>
              <a
                href={apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="app-link mt-3 inline-block break-all text-xs"
              >
                {t("landingAppDownload")}
              </a>
              <p className="mt-2 text-xs">{t("profileAppQrConfigHint")}</p>
            </div>
          </div>
        </section>

        <section className="app-card border border-red-200 p-5 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-red-700">
            {t("profileDeleteTitle")}
          </h2>
          <p className="mt-2 text-sm text-on-surface-variant">
            {isEmployee
              ? t("profileDeleteHintEmployee")
              : t("profileDeleteHint")}
          </p>
          <form className="mt-4 space-y-3" onSubmit={(event) => void handleDeleteAccount(event)}>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-on-surface">
                {t("profileDeleteName")}
              </span>
              <input
                type="text"
                value={deleteName}
                onChange={(event) => {
                  setDeleteName(event.target.value);
                  setDeleteError(null);
                }}
                onPaste={(event) => {
                  event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                }}
                onCopy={(event) => {
                  event.preventDefault();
                }}
                onCut={(event) => {
                  event.preventDefault();
                }}
                onBeforeInput={(event) => {
                  const native = event.nativeEvent as InputEvent;
                  if (native.inputType === "insertFromPaste") {
                    event.preventDefault();
                  }
                }}
                onKeyDown={(event) => {
                  if (
                    (event.ctrlKey || event.metaKey) &&
                    event.key.toLowerCase() === "v"
                  ) {
                    event.preventDefault();
                  }
                }}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                className="app-input w-full"
                disabled={deleteBusy}
              />
            </label>
            {deleteError ? (
              <p className="text-sm text-red-700">{deleteError}</p>
            ) : null}
            <button
              type="submit"
              className="rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              disabled={deleteBusy || deleteName.trim().length === 0}
            >
              {deleteBusy ? t("authLoading") : t("profileDeleteConfirm")}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
