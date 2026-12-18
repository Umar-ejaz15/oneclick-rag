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
    headerSubtitle: a.headerSubtitle || null,
    showStatusDot: a.showStatusDot,
    showTimestamps: a.showTimestamps,
    showAvatars: a.showAvatars,
    showFeedback: a.showFeedback,
    showCopy: a.showCopy,
    showRoute: a.showRoute,
    showGrounding: a.showGrounding,
    disclaimer: a.disclaimer || null,
    teaser: a.teaser || null,
    autoOpenSeconds: a.autoOpenSeconds,
    hideOnMobile: a.hideOnMobile,
    leads: p.settings.leads.mode === "off" ? null : {
      mode: p.settings.leads.mode,
      title: p.settings.leads.title,
      description: p.settings.leads.description,
      askName: p.settings.leads.askName,
      askPhone: p.settings.leads.askPhone,
    },
    handoff: p.settings.handoff.enabled ? { label: p.settings.handoff.label } : null,
  });
});
