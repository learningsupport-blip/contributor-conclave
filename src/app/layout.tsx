import { Navbar } from "@/components/shell/navbar";
import { RequestRecorder } from "@/components/shell/request-recorder";
import { RouteFocus } from "@/components/shell/route-focus";
import { Sidebar } from "@/components/shell/sidebar";
import { SiteFooter } from "@/components/shell/site-footer";
import { ThemeSync } from "@/components/shell/theme-sync";
import { navForSignedInUser, showsWorkspaceSidebar } from "@/components/shell/workspace-items";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { getCurrentUser } from "@/lib/auth/session";
import { enrolledProgramName, programIdFromStudentPath } from "@/lib/student/programs";
import { readAuthorProfile } from "@/lib/site/author";
import { MENTOR_PROFILE_COMPLETION_PATH, mentorProfileGate } from "@/lib/mentor/profile-completion";
import { PROFILE_COMPLETION_PATH, profileCompletionAllows, studentProfileGate } from "@/lib/student/profile-completion";
import { parseTheme, THEME_COOKIE } from "@/lib/theme/theme";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Contributor Conclave",
    template: "%s · Contributor Conclave",
  },
  description: "Mentorship around GitHub contributions and pull-request review.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const pathname = (await headers()).get("x-cc-path") ?? "";
  const completionPath =
    user?.role === "MENTOR" ? MENTOR_PROFILE_COMPLETION_PATH : PROFILE_COMPLETION_PATH;
  const profileGate =
    user?.role === "STUDENT"
      ? await studentProfileGate(user.id)
      : user?.role === "MENTOR"
        ? await mentorProfileGate(user.id)
        : null;
  const profileLocked = Boolean(profileGate?.required && !profileGate.complete);
  if (profileLocked && pathname && !profileCompletionAllows(pathname, completionPath)) {
    redirect(completionPath);
  }
  const sidebarItems =
    profileLocked || !user || !showsWorkspaceSidebar(user.role, pathname, user.screens)
      ? null
      : navForSignedInUser(user.role, user.screens);
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const programId = user?.role === "STUDENT" ? programIdFromStudentPath(pathname) : null;
  const programName = user && programId ? await enrolledProgramName(user.id, programId) : null;

  return (
    <html
      lang="en"
      className={`${geistSans.variable} h-full antialiased${theme === "dark" ? " dark" : ""}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <ThemeSync theme={theme} />
        <a
          href="#content"
          className={`sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-30 focus:bg-paper focus:px-3 focus:py-2 focus:text-ink ${buttonCorners} ${focusRing}`}
        >
          Skip to content
        </a>
        <Suspense fallback={null}>
          <RouteFocus />
        </Suspense>
        <RequestRecorder user={user} />
        <Navbar user={user} theme={theme} items={sidebarItems} lockNavigation={profileLocked} programName={programName} />
        <div className="flex min-h-0 flex-1">
          {sidebarItems ? <Sidebar label="Account" items={sidebarItems} /> : null}
          <div id="content" tabIndex={-1} className="flex min-w-0 flex-1 flex-col outline-none">
            {children}
          </div>
        </div>
        <SiteFooter author={readAuthorProfile()} />
      </body>
    </html>
  );
}
