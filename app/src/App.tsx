import { useEffect } from "react";
import { Sidebar } from "./components/Sidebar";
import { TabBar, type Tab } from "./components/TabBar";
import { HintProvider } from "./components/Hint";
import { Toasts } from "./components/Toasts";
import { shortcutFor } from "./lib/shortcuts";
import { navigate, parseRoute, paths, tabOf, useOrigin, useRoute } from "./router";
import { ActiveWorkout } from "./screens/ActiveWorkout";
import { AdminPeople } from "./screens/AdminPeople";
import { Chains } from "./screens/Chains";
import { FriendWorkout } from "./screens/FriendWorkout";
import { GymPage } from "./screens/GymPage";
import { Home } from "./screens/Home";
import { Login } from "./screens/Login";
import { Notifications } from "./screens/Notifications";
import { PersonPage } from "./screens/PersonPage";
import { Reports } from "./screens/Reports";
import { ExerciseProgress } from "./screens/ExerciseProgress";
import { Social } from "./screens/Social";
import { SplitEditor } from "./screens/SplitEditor";
import { Splits } from "./screens/Splits";
import { SplitTemplates } from "./screens/SplitTemplates";
import { AdminTemplates } from "./screens/AdminTemplates";
import { Stats } from "./screens/Stats";
import { WorkoutDetail } from "./screens/WorkoutDetail";
import { WorkoutHistory } from "./screens/WorkoutHistory";
import { You } from "./screens/You";
import { useAuth } from "./stores/auth";
import { btn, screen } from "./lib/ui";

export default function App() {
  const { status, error, init } = useAuth();
  const route = useRoute();

  useEffect(() => {
    void init();
  }, [init]);

  // The device's zone changes when someone travels; check whenever the app comes back to the front.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") void useAuth.getState().syncTimeZone();
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);

  // Keyboard shortcuts (1-4 for the tabs, n and / for the page's own action), only when signed in.
  useEffect(() => {
    if (status !== "signed-in") return;
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutFor({
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        target: document.activeElement,
        dialogOpen: document.querySelector('[role="dialog"]') !== null,
      });
      if (!action) return;
      if (action.type === "go") {
        const to = { train: paths.home, progress: paths.stats, social: paths.social, you: paths.you }[action.tab];
        e.preventDefault();
        navigate(to);
        return;
      }
      const target = document.querySelector<HTMLElement>(`[data-shortcut="${action.key}"]`);
      if (!target) return;
      e.preventDefault();
      if (target instanceof HTMLInputElement) target.focus();
      else target.click();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [status]);

  let content;
  if (status === "loading") content = <main className={screen("center")}><p className="text-dim">Loading…</p></main>;
  else if (status === "unreachable")
    content = (
      <main className={screen("center")}>
        <h1 className="text-[2.25rem]">Metamorph</h1>
        <p className="text-danger" role="alert">{error ?? "Can't reach the server"}</p>
        <button className={btn("primary")} onClick={() => void init()}>Try again</button>
        <button className={btn("quiet")} onClick={() => useAuth.getState().logout()}>Log out</button>
      </main>
    );
  else if (status === "signed-out") content = <Login />;
  else if (route.name === "workout") content = <ActiveWorkout id={route.id} />;
  else if (route.name === "editWorkout") content = <ActiveWorkout id={route.id} edit />;
  else if (route.name === "history") content = <WorkoutHistory />;
  else if (route.name === "detail") content = <WorkoutDetail id={route.id} />;
  else if (route.name === "stats") content = <Stats />;
  else if (route.name === "exercise") content = <ExerciseProgress id={route.id} variant={route.variant} from={route.from} />;
  else if (route.name === "you") content = <You />;
  else if (route.name === "gym") content = <GymPage id={route.id} />;
  else if (route.name === "person") content = <PersonPage id={route.id} />;
  else if (route.name === "friendWorkout") content = <FriendWorkout id={route.id} workoutId={route.workoutId} />;
  else if (route.name === "notifications") content = <Notifications />;
  else if (route.name === "reports") content = <Reports />;
  else if (route.name === "adminPeople") content = <AdminPeople />;
  else if (route.name === "chains") content = <Chains />;
  else if (route.name === "splits") content = <Splits />;
  else if (route.name === "splitTemplates") content = <SplitTemplates />;
  else if (route.name === "adminTemplates") content = <AdminTemplates />;
  else if (route.name === "split") content = <SplitEditor id={route.id} />;
  else if (route.name === "social") content = <Social />;
  else content = <Home />;

  // Main navigation stays pinned on every signed-in screen except the active workout,
  // which has its own sticky Finish bar and should not be left by a stray tap.
  const showTabs = status === "signed-in" && route.name !== "workout" && route.name !== "editWorkout";
  const origin = useOrigin();
  const tab: Tab | null =
    route.name === "exercise"
      ? route.from
        ? (tabOf(parseRoute(`#${route.from}`)) ?? "progress")
        : "progress"
      : route.name === "gym" || route.name === "person" || route.name === "friendWorkout"
        ? (origin?.tab ?? "social")
        : tabOf(route);

  return (
    <HintProvider delay={500}>
      {/* On wide screens the sidebar sits beside the content; below 900px CSS hides it and the tab bar shows. */}
      <div className="lg:has-[>.sidebar]:grid lg:has-[>.sidebar]:grid-cols-[208px_minmax(0,1fr)]">
        {showTabs && <Sidebar current={tab} />}
        <div className="lg:min-w-0">{content}</div>
      </div>
      {showTabs && <TabBar current={tab} />}
      <Toasts />
    </HintProvider>
  );
}
