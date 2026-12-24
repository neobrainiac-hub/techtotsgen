import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router-dom';
import { Button, LoadingScreen } from '../components/ui';
import { FocusedShell } from '../components/layout/FocusedShell';
import { useAuth } from '../contexts/AuthContext';
import { readSharedPostId } from '../lib/postLink';
import { AuthCallbackPage } from '../modules/auth/pages/AuthCallbackPage';
import { PasswordRecoveryPage } from '../modules/auth/pages/PasswordRecoveryPage';
import { SignInPage } from '../modules/auth/pages/SignInPage';
import { SignUpPage } from '../modules/auth/pages/SignUpPage';
import { VerifyAccountPage } from '../modules/auth/pages/VerifyAccountPage';
import { ArcadeHubPage } from '../modules/arcade/pages/ArcadeHubPage';
import { ArcadeLobbyPage } from '../modules/arcade/pages/ArcadeLobbyPage';
import { ArcadePlayPage } from '../modules/arcade/pages/ArcadePlayPage';
import { BibleHubPage } from '../modules/bible/pages/BibleHubPage';
import { BiblePlansPage } from '../modules/bible/pages/BiblePlansPage';
import { BibleReaderPage } from '../modules/bible/pages/BibleReaderPage';
import { CommunitiesDirectoryPage } from '../modules/communities/pages/CommunitiesDirectoryPage';
import { CommunityDetailPage } from '../modules/communities/pages/CommunityDetailPage';
import { CommunityManagementPage } from '../modules/communities/pages/CommunityManagementPage';
import { EventDetailPage } from '../modules/events/pages/EventDetailPage';
import { EventsHubPage } from '../modules/events/pages/EventsHubPage';
import { DiscoverPage } from '../modules/discover/pages/DiscoverPage';
import { ExploreHubPage } from '../modules/explore/pages/ExploreHubPage';
import { ExplorePeoplePage } from '../modules/explore/pages/ExplorePeoplePage';
import { ExploreTrendingPage } from '../modules/explore/pages/ExploreTrendingPage';
import { HomeFeedPage } from '../modules/home/pages/HomeFeedPage';
import { PostDetailPage } from '../modules/home/pages/PostDetailPage';
import { LearningAchievementsPage } from '../modules/learning/pages/LearningAchievementsPage';
import { LearningHubPage } from '../modules/learning/pages/LearningHubPage';
import { LearningProgressPage } from '../modules/learning/pages/LearningProgressPage';
import { LiveClassroomPage } from '../modules/live/pages/LiveClassroomPage';
import { LiveDashboardPage } from '../modules/live/pages/LiveDashboardPage';
import { LiveReplayPage } from '../modules/live/pages/LiveReplayPage';
import { MessagesGroupPage } from '../modules/messages/pages/MessagesGroupPage';
import { MessagesInboxPage } from '../modules/messages/pages/MessagesInboxPage';
import { NotificationsPage } from '../modules/notifications/pages/NotificationsPage';
import { OnboardingConnectPage } from '../modules/onboarding/pages/OnboardingConnectPage';
import { OnboardingIdentityPage } from '../modules/onboarding/pages/OnboardingIdentityPage';
import { OnboardingPreferencesPage } from '../modules/onboarding/pages/OnboardingPreferencesPage';
import { OnboardingProfilePage } from '../modules/onboarding/pages/OnboardingProfilePage';
import { ProfilePage } from '../modules/profile/pages/ProfilePage';
import { ProjectWorkspacePage } from '../modules/projects/pages/ProjectWorkspacePage';
import { ProjectsHubPage } from '../modules/projects/pages/ProjectsHubPage';
import { ResourcesHubPage } from '../modules/resources/pages/ResourcesHubPage';
import { SettingsPage } from '../modules/settings/pages/SettingsPage';
import { StoryViewerPage } from '../modules/stories/pages/StoryViewerPage';
import { SupportPage } from '../modules/support/pages/SupportPage';
import { WatchHomePage } from '../modules/watch/pages/WatchHomePage';
import { WatchPlayerPage } from '../modules/watch/pages/WatchPlayerPage';
import { WatchStudioPage } from '../modules/watch/pages/WatchStudioPage';
import { GuestOnlyRoute, RequireAuth, resolveEntryDecision } from './RouteGuards';

/**
 * Sends a legacy flat path to its canonical home under one of the five
 * destinations, keeping the query string so deep links survive the move.
 */
function LegacyRedirect({ pattern }: { pattern: string }) {
  const params = useParams();
  const { search } = useLocation();
  const target = pattern.replace(/:(\w+)/g, (_, key: string) => String(params[key] ?? ''));
  return <Navigate to={`${target}${search}`} replace />;
}

/**
 * The app entry. Shared post links arrive here as `/?post=<id>` so the host
 * serves the app itself, then this forwards to the post's own route.
 */
function EntryRedirect() {
  const { search } = useLocation();
  const { user, profile, isLoading } = useAuth();
  const sharedPostId = readSharedPostId(search);
  if (sharedPostId) {
    return <Navigate to={`/posts/${encodeURIComponent(sharedPostId)}`} replace />;
  }

  const decision = resolveEntryDecision({
    isLoading,
    hasUser: Boolean(user),
    profile,
  });

  if (decision === 'loading') {
    return <LoadingScreen />;
  }
  if (decision === 'redirect-onboarding') {
    return <Navigate to="/onboarding/profile" replace />;
  }
  if (decision === 'redirect-home') {
    return <Navigate to="/home" replace />;
  }
  return <Navigate to="/auth/signin" replace />;
}

function NotFoundPage() {
  return (
    <FocusedShell backTo="/auth/signin" backLabel="Sign in">
      <div className="max-w-md mx-auto text-center flex flex-col items-center gap-gutter-md">
        <h1 className="font-headline text-headline-lg">Page not found</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          The page you requested does not exist or has moved within TechTotsGen.
        </p>
        <div className="flex items-center gap-gutter-sm">
          <Link to="/auth/signin">
            <Button variant="primary">Go to sign in</Button>
          </Link>
          <Link to="/home">
            <Button variant="secondary">Open Home</Button>
          </Link>
        </div>
      </div>
    </FocusedShell>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Entry — the sign-in screen is the app's first screen */}
        <Route path="/" element={<EntryRedirect />} />

        {/* Authentication */}
        <Route
          path="/auth/signin"
          element={
            <GuestOnlyRoute>
              <SignInPage />
            </GuestOnlyRoute>
          }
        />
        <Route
          path="/auth/signup"
          element={
            <GuestOnlyRoute>
              <SignUpPage />
            </GuestOnlyRoute>
          }
        />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/auth/verify" element={<VerifyAccountPage />} />
        <Route path="/auth/recovery" element={<PasswordRecoveryPage />} />

        {/* 4-Step Onboarding */}
        <Route
          path="/onboarding/profile"
          element={
            <RequireAuth>
              <OnboardingProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="/onboarding/identity"
          element={
            <RequireAuth>
              <OnboardingIdentityPage />
            </RequireAuth>
          }
        />
        <Route
          path="/onboarding/preferences"
          element={
            <RequireAuth>
              <OnboardingPreferencesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/onboarding/connect"
          element={
            <RequireAuth>
              <OnboardingConnectPage />
            </RequireAuth>
          }
        />

        {/* HOME — social feed and personal dashboard */}
        <Route
          path="/home"
          element={
            <RequireAuth requireCompletedOnboarding>
              <HomeFeedPage />
            </RequireAuth>
          }
        />
        <Route
          path="/posts/:postId"
          element={
            <RequireAuth>
              <PostDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/stories/:authorId"
          element={
            <RequireAuth>
              <StoryViewerPage />
            </RequireAuth>
          }
        />
        <Route
          path="/notifications"
          element={
            <RequireAuth>
              <NotificationsPage />
            </RequireAuth>
          }
        />


        {/* EXPLORE — discovery centre */}
        <Route
          path="/explore"
          element={
            <RequireAuth>
              <ExploreHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/explore/people"
          element={
            <RequireAuth>
              <ExplorePeoplePage />
            </RequireAuth>
          }
        />
        <Route
          path="/explore/communities"
          element={
            <RequireAuth>
              <CommunitiesDirectoryPage />
            </RequireAuth>
          }
        />
        <Route
          path="/explore/communities/:slug"
          element={
            <RequireAuth>
              <CommunityDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/explore/communities/:slug/manage"
          element={
            <RequireAuth>
              <CommunityManagementPage />
            </RequireAuth>
          }
        />
        <Route
          path="/explore/projects"
          element={
            <RequireAuth>
              <ProjectsHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/explore/projects/:projectId"
          element={
            <RequireAuth>
              <ProjectWorkspacePage />
            </RequireAuth>
          }
        />
        <Route
          path="/explore/resources"
          element={
            <RequireAuth>
              <ResourcesHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/explore/trending"
          element={
            <RequireAuth>
              <ExploreTrendingPage />
            </RequireAuth>
          }
        />
        <Route
          path="/explore/search"
          element={
            <RequireAuth>
              <DiscoverPage />
            </RequireAuth>
          }
        />

        {/* CHATS — communication centre */}
        <Route
          path="/chats"
          element={
            <RequireAuth>
              <MessagesInboxPage />
            </RequireAuth>
          }
        />
        <Route
          path="/chats/:conversationId"
          element={
            <RequireAuth>
              <MessagesGroupPage />
            </RequireAuth>
          }
        />

        {/* LEARNING — education centre */}
        <Route
          path="/learning"
          element={
            <RequireAuth>
              <LearningHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/courses"
          element={
            <RequireAuth>
              <WatchHomePage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/courses/:videoId"
          element={
            <RequireAuth>
              <WatchPlayerPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/studio"
          element={
            <RequireAuth>
              <WatchStudioPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/live"
          element={
            <RequireAuth>
              <LiveDashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/recordings"
          element={
            <RequireAuth>
              <LiveDashboardPage key="learning-recordings" initialTab="recordings" />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/live/:sessionId"
          element={
            <RequireAuth>
              <LiveClassroomPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/live/:sessionId/replay"
          element={
            <RequireAuth>
              <LiveReplayPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/games"
          element={
            <RequireAuth>
              <ArcadeHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/games/play/:gameSlug"
          element={
            <RequireAuth>
              <ArcadePlayPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/games/lobby/:lobbyId"
          element={
            <RequireAuth>
              <ArcadeLobbyPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/reading"
          element={
            <RequireAuth>
              <BibleHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/reading/plans"
          element={
            <RequireAuth>
              <BiblePlansPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/reading/:book/:chapter"
          element={
            <RequireAuth>
              <BibleReaderPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/events"
          element={
            <RequireAuth>
              <EventsHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/events/:eventId"
          element={
            <RequireAuth>
              <EventDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/progress"
          element={
            <RequireAuth>
              <LearningProgressPage />
            </RequireAuth>
          }
        />
        <Route
          path="/learning/achievements"
          element={
            <RequireAuth>
              <LearningAchievementsPage />
            </RequireAuth>
          }
        />

        {/* PROFILE — personal space */}
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile/saved"
          element={
            <RequireAuth>
              <ProfilePage key="profile-saved" initialTab="saved" />
            </RequireAuth>
          }
        />
        <Route
          path="/profile/achievements"
          element={
            <RequireAuth>
              <ProfilePage key="profile-achievements" initialTab="badges" />
            </RequireAuth>
          }
        />
        <Route
          path="/profile/settings"
          element={
            <RequireAuth>
              <SettingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile/help"
          element={
            <RequireAuth>
              <SupportPage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile/:username"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />

        {/* Legacy flat paths — permanently redirected to their destination */}
        <Route path="/discover" element={<LegacyRedirect pattern="/explore" />} />
        <Route path="/communities" element={<LegacyRedirect pattern="/explore/communities" />} />
        <Route
          path="/communities/:slug"
          element={<LegacyRedirect pattern="/explore/communities/:slug" />}
        />
        <Route
          path="/communities/:slug/manage"
          element={<LegacyRedirect pattern="/explore/communities/:slug/manage" />}
        />
        <Route path="/projects" element={<LegacyRedirect pattern="/explore/projects" />} />
        <Route
          path="/projects/:projectId"
          element={<LegacyRedirect pattern="/explore/projects/:projectId" />}
        />
        <Route path="/resources" element={<LegacyRedirect pattern="/explore/resources" />} />

        <Route path="/messages" element={<LegacyRedirect pattern="/chats" />} />
        <Route
          path="/messages/groups/:conversationId"
          element={<LegacyRedirect pattern="/chats/:conversationId" />}
        />

        <Route path="/watch" element={<LegacyRedirect pattern="/learning/courses" />} />
        <Route path="/watch/studio" element={<LegacyRedirect pattern="/learning/studio" />} />
        <Route
          path="/watch/:videoId"
          element={<LegacyRedirect pattern="/learning/courses/:videoId" />}
        />
        <Route path="/live" element={<LegacyRedirect pattern="/learning/live" />} />
        <Route
          path="/live/:sessionId"
          element={<LegacyRedirect pattern="/learning/live/:sessionId" />}
        />
        <Route path="/arcade" element={<LegacyRedirect pattern="/learning/games" />} />
        <Route
          path="/arcade/play/:gameSlug"
          element={<LegacyRedirect pattern="/learning/games/play/:gameSlug" />}
        />
        <Route
          path="/arcade/lobby/:lobbyId"
          element={<LegacyRedirect pattern="/learning/games/lobby/:lobbyId" />}
        />
        <Route path="/bible" element={<LegacyRedirect pattern="/learning/reading" />} />
        <Route path="/bible/plans" element={<LegacyRedirect pattern="/learning/reading/plans" />} />
        <Route
          path="/bible/read/:book/:chapter"
          element={<LegacyRedirect pattern="/learning/reading/:book/:chapter" />}
        />
        <Route path="/events" element={<LegacyRedirect pattern="/learning/events" />} />
        <Route
          path="/events/:eventId"
          element={<LegacyRedirect pattern="/learning/events/:eventId" />}
        />
        <Route path="/settings" element={<LegacyRedirect pattern="/profile/settings" />} />
        <Route path="/support" element={<LegacyRedirect pattern="/profile/help" />} />

        {/* Fallback */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
