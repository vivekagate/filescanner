import { Box } from "@mantine/core";
import { useEffect } from "react";
import { Group as PanelGroup, Panel, Separator } from "react-resizable-panels";
import classes from "./App.module.css";
import { AppHeader } from "./components/AppHeader";
import { ExplorerPanel } from "./components/ExplorerPanel";
import { FileTypesPanel } from "./components/FileTypesPanel";
import { HomeView } from "./components/HomeView";
import { ScanningView } from "./components/ScanningView";
import { StatusBar } from "./components/StatusBar";
import { SummaryBar } from "./components/SummaryBar";
import { TreemapPanel } from "./components/TreemapPanel";
import { useScanStore } from "./store/useScanStore";

export default function App() {
  const status = useScanStore((s) => s.status);
  const hasResult = useScanStore((s) => s.result !== null);
  const loadVolumes = useScanStore((s) => s.loadVolumes);

  useEffect(() => {
    loadVolumes();
  }, [loadVolumes]);

  // Native-feeling right click: suppress the webview menu except on inputs.
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      if (!el.closest("input, textarea, [data-selectable]")) e.preventDefault();
    };
    window.addEventListener("contextmenu", handler);
    return () => window.removeEventListener("contextmenu", handler);
  }, []);

  let body;
  if (status === "scanning") body = <ScanningView />;
  else if (hasResult) body = <Workspace />;
  else body = <HomeView />;

  return (
    <Box className={classes.shell}>
      <Box component="header" className={classes.header}>
        <AppHeader />
      </Box>
      {hasResult && status !== "scanning" && (
        <Box className={classes.summary}>
          <SummaryBar />
        </Box>
      )}
      <Box component="main" className={classes.main}>
        {body}
      </Box>
      <Box component="footer" className={classes.footer}>
        <StatusBar />
      </Box>
    </Box>
  );
}

function Workspace() {
  return (
    <Box className={classes.workspace}>
      <PanelGroup orientation="vertical">
        <Panel defaultSize="58%" minSize="20%">
          <PanelGroup orientation="horizontal">
            <Panel defaultSize="64%" minSize="30%">
              <ExplorerPanel />
            </Panel>
            <Separator className={classes.separator} />
            <Panel defaultSize="36%" minSize="20%">
              <FileTypesPanel />
            </Panel>
          </PanelGroup>
        </Panel>
        <Separator className={classes.separator} />
        <Panel defaultSize="42%" minSize="15%">
          <TreemapPanel />
        </Panel>
      </PanelGroup>
    </Box>
  );
}
