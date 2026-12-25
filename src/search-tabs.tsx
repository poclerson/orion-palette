import {
  Action,
  ActionPanel,
  closeMainWindow,
  Color,
  getPreferenceValues,
  Icon,
  Keyboard,
  List,
  showToast,
  Toast,
} from "@raycast/api";
import { getFavicon, useCachedPromise } from "@raycast/utils";
import { closeTab, listWindows, OrionNotRunningError, OrionTab, OrionWindow, switchToTab } from "./orion";

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function tabIcon(url: string) {
  return url.startsWith("http") ? getFavicon(url, { fallback: Icon.Globe }) : Icon.Globe;
}

export default function SearchTabs() {
  const { includeHiddenWindows } = getPreferenceValues<Preferences.SearchTabs>();
  const { data, isLoading, error, revalidate, mutate } = useCachedPromise(listWindows, [includeHiddenWindows], {
    keepPreviousData: true,
    failureToastOptions: { title: "Couldn't read Orion tabs" },
  });

  const windows = data ?? [];

  if (error instanceof OrionNotRunningError) {
    return (
      <List>
        <List.EmptyView icon={Icon.AppWindow} title="Orion is not running" />
      </List>
    );
  }

  async function onSwitch(tab: OrionTab) {
    try {
      await switchToTab(tab);
      await closeMainWindow({ clearRootSearch: true });
    } catch (e) {
      await showToast({ style: Toast.Style.Failure, title: "Couldn't switch tab", message: String(e) });
      revalidate();
    }
  }

  async function onClose(tab: OrionTab) {
    const toast = await showToast({ style: Toast.Style.Animated, title: "Closing tab" });
    try {
      await mutate(closeTab(tab), {
        optimisticUpdate: (current) =>
          current?.map((w) =>
            w.id === tab.windowId ? { ...w, tabs: w.tabs.filter((t) => t.index !== tab.index) } : w,
          ),
      });
      toast.style = Toast.Style.Success;
      toast.title = "Tab closed";
    } catch (e) {
      toast.style = Toast.Style.Failure;
      toast.title = "Couldn't close tab";
      toast.message = e instanceof Error ? e.message : String(e);
    }
  }

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search Orion tabs…">
      {windows.map((w, wi) => (
        <WindowSection
          key={w.id}
          window={w}
          label={windowLabel(w, wi)}
          onSwitch={onSwitch}
          onClose={onClose}
          onRefresh={revalidate}
        />
      ))}
    </List>
  );
}

function windowLabel(w: OrionWindow, position: number): string {
  if (!w.visible) return `Hidden window — ${w.name}`;
  return position === 0 ? "Front window" : `Window — ${w.name}`;
}

function WindowSection(props: {
  window: OrionWindow;
  label: string;
  onSwitch: (t: OrionTab) => void;
  onClose: (t: OrionTab) => void;
  onRefresh: () => void;
}) {
  const { window: w, label, onSwitch, onClose, onRefresh } = props;
  return (
    <List.Section title={label} subtitle={`${w.tabs.length} tabs`}>
      {w.tabs.map((tab) => {
        const host = hostOf(tab.url);
        return (
          <List.Item
            key={`${w.id}-${tab.index}-${tab.url}`}
            icon={tabIcon(tab.url)}
            title={tab.title}
            subtitle={host}
            keywords={[host, tab.url]}
            accessories={tab.isActive ? [{ tag: { value: "Active", color: Color.Green } }] : []}
            actions={
              <ActionPanel>
                <ActionPanel.Section>
                  <Action title="Switch to Tab" icon={Icon.ArrowRight} onAction={() => onSwitch(tab)} />
                  <Action.CopyToClipboard title="Copy URL" content={tab.url} shortcut={Keyboard.Shortcut.Common.Copy} />
                  <Action.CopyToClipboard
                    title="Copy as Markdown Link"
                    content={`[${tab.title}](${tab.url})`}
                    shortcut={{ modifiers: ["cmd", "shift"], key: "m" }}
                  />
                </ActionPanel.Section>
                <ActionPanel.Section>
                  <Action
                    title="Close Tab"
                    icon={Icon.XMarkCircle}
                    style={Action.Style.Destructive}
                    shortcut={Keyboard.Shortcut.Common.Remove}
                    onAction={() => onClose(tab)}
                  />
                  <Action
                    title="Refresh"
                    icon={Icon.ArrowClockwise}
                    shortcut={Keyboard.Shortcut.Common.Refresh}
                    onAction={onRefresh}
                  />
                </ActionPanel.Section>
              </ActionPanel>
            }
          />
        );
      })}
    </List.Section>
  );
}
