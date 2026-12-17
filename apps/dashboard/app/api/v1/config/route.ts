import { preflight, publicHandler, publicProject } from "@/lib/http";

export const OPTIONS = preflight;

/** Everything the widget needs to draw itself, as saved on the Appearance page */
export const GET = publicHandler(async (req) => {
  const p = await publicProject(req);
  const a = p.appearance;
  return Response.json({
    projectName: p.name,
    botName: a.botName || p.name,
    avatarUrl: a.avatarUrl || null,
    welcomeTitle: a.welcomeTitle,
    welcomeMessage: a.welcomeMessage,
    suggestedQuestions: a.suggestedQuestions,
    placeholder: a.placeholder,
    position: a.position,
    theme: a.theme,
    themeOverrides: a.themeOverrides,
    colorScheme: a.colorScheme,
    showSources: a.showSources,
    allowUploads: p.settings.security.allowVisitorUploads,
    showBranding: a.showBranding,
    launcherLabel: a.launcherLabel || null,
  });
});
