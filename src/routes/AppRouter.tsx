import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Button } from '../components/ui';
import { FocusedShell } from '../components/layout/FocusedShell';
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
import { DiscoverPage } from '../modules/discover/pages/DiscoverPage';
import { EventDetailPage } from '../modules/events/pages/EventDetailPage';
import { EventsHubPage } from '../modules/events/pages/EventsHubPage';
import { HomeFeedPage } from '../modules/home/pages/HomeFeedPage';
import { PostDetailPage } from '../modules/home/pages/PostDetailPage';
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
import { WelcomePage } from '../modules/public/WelcomePage';
import { ResourcesHubPage } from '../modules/resources/pages/ResourcesHubPage';
import { SettingsPage } from '../modules/settings/pages/SettingsPage';
import { StoryViewerPage } from '../modules/stories/pages/StoryViewerPage';
import { SupportPage } from '../modules/support/pages/SupportPage';
import { WatchHomePage } from '../modules/watch/pages/WatchHomePage';
import { WatchPlayerPage } from '../modules/watch/pages/WatchPlayerPage';
import { WatchStudioPage } from '../modules/watch/pages/WatchStudioPage';
import { GuestOnlyRoute, RequireAuth } from './RouteGuards';

function NotFoundPage() {
  return (
    <FocusedShell backTo="/" backLabel="Welcome">
      <div className="max-w-md mx-auto text-center flex flex-col items-center gap-gutter-md">
        <h1 className="font-headline text-headline-lg">Page not found</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          The page you requested does not exist or has moved within TechTotsGen.
        </p>
        <div className="flex items-center gap-gutter-sm">
          <Link to="/">
            <Button variant="primary">Go to welcome</Button>
          </Link>
          <Link to="/home">
            <Button variant="secondary">Open workspace</Button>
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
        {/* Welcome (unauthenticated entry) */}
        <Route
          path="/"
          element={
            <GuestOnlyRoute>
              <WelcomePage />
            </GuestOnlyRoute>
          }
        />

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

        {/* Core Social & Discovery */}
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
          path="/discover"
          element={
            <RequireAuth>
              <DiscoverPage />
            </RequireAuth>
          }
        />

        {/* Communities */}
        <Route
          path="/communities"
          element={
            <RequireAuth>
              <CommunitiesDirectoryPage />
            </RequireAuth>
          }
        />
        <Route
          path="/communities/:slug"
          element={
            <RequireAuth>
              <CommunityDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/communities/:slug/manage"
          element={
            <RequireAuth>
              <CommunityManagementPage />
            </RequireAuth>
          }
        />

        {/* Watch, Messages & Live */}
        <Route
          path="/watch"
          element={
            <RequireAuth>
              <WatchHomePage />
            </RequireAuth>
          }
        />
        <Route
          path="/watch/studio"
          element={
            <RequireAuth>
              <WatchStudioPage />
            </RequireAuth>
          }
        />
        <Route
          path="/watch/:videoId"
          element={
            <RequireAuth>
              <WatchPlayerPage />
            </RequireAuth>
          }
        />
        <Route
          path="/messages"
          element={
            <RequireAuth>
              <MessagesInboxPage />
            </RequireAuth>
          }
        />
        <Route
          path="/messages/groups/:conversationId"
          element={
            <RequireAuth>
              <MessagesGroupPage />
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
        <Route
          path="/live"
          element={
            <RequireAuth>
              <LiveDashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/live/:sessionId/replay"
          element={
            <RequireAuth>
              <LiveReplayPage />
            </RequireAuth>
          }
        />
        <Route
          path="/live/:sessionId"
          element={
            <RequireAuth>
              <LiveClassroomPage />
            </RequireAuth>
          }
        />

        {/* Events, Arcade & Projects */}
        <Route
          path="/events"
          element={
            <RequireAuth>
              <EventsHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/events/:eventId"
          element={
            <RequireAuth>
              <EventDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/arcade"
          element={
            <RequireAuth>
              <ArcadeHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/arcade/play/:gameSlug"
          element={
            <RequireAuth>
              <ArcadePlayPage />
            </RequireAuth>
          }
        />
        <Route
          path="/arcade/lobby/:lobbyId"
          element={
            <RequireAuth>
              <ArcadeLobbyPage />
            </RequireAuth>
          }
        />
        <Route
          path="/projects"
          element={
            <RequireAuth>
              <ProjectsHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/projects/:projectId"
          element={
            <RequireAuth>
              <ProjectWorkspacePage />
            </RequireAuth>
          }
        />

        {/* Bible & Resources */}
        <Route
          path="/bible"
          element={
            <RequireAuth>
              <BibleHubPage />
            </RequireAuth>
          }
        />
        <Route
          path="/bible/plans"
          element={
            <RequireAuth>
              <BiblePlansPage />
            </RequireAuth>
          }
        />
        <Route
          path="/bible/read/:book/:chapter"
          element={
            <RequireAuth>
              <BibleReaderPage />
            </RequireAuth>
          }
        />
        <Route
          path="/resources"
          element={
            <RequireAuth>
              <ResourcesHubPage />
            </RequireAuth>
          }
        />

        {/* Profile, Settings & Support */}
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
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
        <Route
          path="/settings"
          element={
            <RequireAuth>
              <SettingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/support"
          element={
            <RequireAuth>
              <SupportPage />
            </RequireAuth>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
