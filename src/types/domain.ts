export type ThemeMode = 'dark' | 'light';

export type PrimaryRole = 'learner' | 'creator' | 'mentor';
export type PlatformRole = 'user' | 'moderator' | 'admin';

export interface NotificationSettings {
  replies: boolean;
  mentions: boolean;
  events: boolean;
  live: boolean;
  digest?: boolean;
}

export interface UserProfile {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  dateOfBirth: string | null;
  isMinor: boolean;
  primaryRole: PrimaryRole;
  platformRole: PlatformRole;
  onboardingCompleted: boolean;
}

export interface UserPreferences {
  theme: ThemeMode;
  readerFontSize: 'sm' | 'md' | 'lg';
  reducedMotion: boolean;
  alwaysShowCaptions?: boolean;
  showOnlineStatus?: boolean;
  dmPermission: 'everyone' | 'followers' | 'none';
  discoverableProfile: boolean;
  notificationSettings: NotificationSettings;
}

export interface InterestItem {
  id: string;
  slug: string;
  label: string;
  category: 'topic' | 'learning_style';
}

export interface SuggestedCreator {
  id: string;
  displayName: string;
  username: string;
  subtitle: string;
  avatarUrl: string | null;
  isLiveRecord?: boolean;
}

export interface SuggestedCommunity {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  isLiveRecord?: boolean;
}

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: string;
  badgeCount?: number;
  isLiveIndicator?: boolean;
  group: 'primary' | 'explore' | 'account';
  /** Included in the compact authenticated mobile navigation bar. */
  mobilePrimary?: boolean;
}

export interface RouteModuleMeta {
  id: string;
  title: string;
  subtitle: string;
  phase: string;
  sourceScreens: string[];
  capabilities: string[];
  primaryActionLabel?: string;
  primaryActionPath?: string;
}

export type PostVisibility = 'public' | 'followers' | 'community';
export type PostModerationStatus = 'approved' | 'pending' | 'removed';
export type ReactionKind = 'like' | 'celebrate' | 'insightful';

export interface AuthorSummary {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  primaryRole?: PrimaryRole;
}

export interface FeedPost {
  id: string;
  authorId: string;
  author: AuthorSummary;
  communityId: string | null;
  communitySlug?: string | null;
  communityName?: string | null;
  title: string | null;
  body: string;
  mediaUrls: string[];
  topicTags: string[];
  isAnnouncement: boolean;
  visibility: PostVisibility;
  moderationStatus: PostModerationStatus;
  createdAt: string;
  updatedAt: string;
  likesCount: number;
  commentsCount: number;
  savesCount: number;
  viewerHasLiked: boolean;
  viewerHasSaved: boolean;
  durationLabel?: string;
  postTypeLabel?: string;
}

export interface CommentItem {
  id: string;
  authorId: string;
  author: AuthorSummary;
  targetType: 'post' | 'video' | 'discussion' | 'project';
  targetId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  replies: CommentItem[];
}

export interface StoryHighlight {
  id: string;
  label: string;
  avatarUrl: string | null;
  ringVariant: 'primary' | 'success' | 'neutral';
  targetPath: string;
}

export interface TrendingTopic {
  tag: string;
  postsCount: number;
}

export interface ActivityHighlight {
  id: string;
  icon: string;
  iconVariant: 'primary' | 'success';
  actorName?: string;
  text: string;
  timeAgo: string;
  targetPath?: string;
}

export interface CommunitySummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  coverUrl: string | null;
  isPrivate: boolean;
  youthSafeOnly: boolean;
  requirePostApproval: boolean;
  createdBy: string;
  createdAt: string;
  membersCount: number;
  viewerMembershipStatus: 'none' | 'active' | 'pending' | 'banned';
  viewerRole: 'none' | 'member' | 'moderator' | 'owner';
}

export interface CommunityMember {
  communityId: string;
  userId: string;
  role: 'member' | 'moderator' | 'owner';
  status: 'active' | 'pending' | 'banned';
  joinedAt: string;
  profile: AuthorSummary;
}

export interface CommunityDiscussion {
  id: string;
  communityId: string;
  authorId: string;
  author: AuthorSummary;
  title: string;
  body: string;
  isPinned: boolean;
  isLocked: boolean;
  repliesCount: number;
  createdAt: string;
}

export interface CommunityChatMessage {
  id: string;
  communityId: string;
  channelName: string;
  senderId: string;
  sender: AuthorSummary;
  body: string;
  createdAt: string;
}

export interface ModerationQueueItem {
  id: string;
  targetType: 'post' | 'comment';
  targetId: string;
  summary: string;
  channelLabel: string;
  authorName: string;
  createdAt: string;
}

export interface DiscoverCardItem {
  id: string;
  kind: 'Community' | 'Post' | 'Watch Series' | 'Resource';
  title: string;
  summary: string;
  category: 'stem' | 'design' | 'coding' | 'faith';
  keywords: string;
  imageUrl: string | null;
  actionLabel: string;
  actionPath: string;
}

export interface VideoItem {
  id: string;
  creatorId: string;
  creator: AuthorSummary;
  title: string;
  description: string;
  category: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  viewsCount: number;
  isPublished: boolean;
  createdAt: string;
  viewerHasSaved: boolean;
  viewerIsSubscribed: boolean;
}

export interface PlaylistSummary {
  id: string;
  ownerId: string;
  title: string;
  isPublic: boolean;
  videoIds: string[];
  createdAt: string;
}

export type ConversationType = 'dm' | 'group';
export type RequestStatus = 'accepted' | 'pending' | 'declined';

export interface ConversationParticipant {
  conversationId: string;
  userId: string;
  role: 'member' | 'admin';
  requestStatus: RequestStatus;
  isMuted: boolean;
  nickname?: string | null;
  profile: AuthorSummary;
}

export interface ConversationSummary {
  id: string;
  type: ConversationType;
  title: string;
  subtitle: string;
  avatarUrl: string | null;
  pinnedNotice: string | null;
  requireInviteApproval: boolean;
  createdBy: string;
  createdAt: string;
  viewerRequestStatus: RequestStatus;
  viewerIsMuted: boolean;
  lastMessageText: string;
  lastMessageAt: string;
  membersCount: number;
  participants: ConversationParticipant[];
}

export interface MessageReactionSummary {
  emoji: string;
  userIds: string[];
}

export interface MessageReplyPreview {
  id: string;
  senderName: string;
  body: string;
}

export type MessageAttachmentKind = 'image' | 'video' | 'audio';

export interface DirectMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  sender: AuthorSummary;
  body: string;
  attachmentUrl: string | null;
  attachmentKind?: MessageAttachmentKind | null;
  createdAt: string;
  editedAt?: string | null;
  deletedAt?: string | null;
  replyTo?: MessageReplyPreview | null;
  reactions?: MessageReactionSummary[];
}

export type LiveSessionStatus = 'scheduled' | 'live' | 'ended';

export interface LiveSessionItem {
  id: string;
  hostId: string;
  host: AuthorSummary;
  title: string;
  topic: string;
  roomLabel: string;
  scheduledAt: string;
  status: LiveSessionStatus;
  isMentorModerated: boolean;
  recordingUrl: string | null;
  thumbnailUrl: string | null;
  participantsCount: number;
  viewerReminderSet: boolean;
}

export interface LiveParticipant {
  sessionId: string;
  userId: string;
  role: 'host' | 'moderator' | 'participant';
  handRaised: boolean;
  profile: AuthorSummary;
}

export interface LiveChatMessage {
  id: string;
  sessionId: string;
  senderId: string;
  sender: AuthorSummary;
  body: string;
  createdAt: string;
}

export interface EventScheduleSlot {
  time: string;
  title: string;
  speaker: string;
}

export interface EventRegistration {
  eventId: string;
  userId: string;
  trackInterest: string;
  status: 'confirmed' | 'waitlist' | 'cancelled';
  ticketCode: string;
  attendeeName: string;
  registeredAt: string;
}

export interface EventItem {
  id: string;
  organizerId: string;
  organizer: AuthorSummary;
  title: string;
  description: string;
  category: string;
  startsAt: string;
  endsAt: string;
  locationLabel: string;
  capacity: number;
  confirmedCount: number;
  waitlistCount?: number;
  bannerUrl: string | null;
  schedule: EventScheduleSlot[];
  viewerRegistration: EventRegistration | null;
  createdAt: string;
}

export interface ArcadeGame {
  id: string;
  slug: string;
  title: string;
  description: string;
  maxPlayers: number;
  category: 'logic' | 'stem' | 'multiplayer';
  difficulty: string;
  coverUrl: string | null;
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  gameId: string;
  gameTitle: string;
  userId: string;
  player: AuthorSummary;
  score: number;
  xpEarned: number;
  durationMs: number | null;
  createdAt: string;
}

export interface ArcadeAchievement {
  id: string;
  slug: string;
  title: string;
  description: string;
  xpReward: number;
  icon: string;
  earnedAt: string | null;
}

export interface ArcadeLobbyPlayer {
  lobbyId: string;
  userId: string;
  isReady: boolean;
  joinedAt: string;
  profile: AuthorSummary;
}

export interface ArcadeLobby {
  id: string;
  gameId: string;
  gameSlug: string;
  gameTitle: string;
  maxPlayers: number;
  hostId: string;
  host: AuthorSummary;
  title: string;
  roomCode: string;
  status: 'waiting' | 'active' | 'finished';
  players: ArcadeLobbyPlayer[];
  createdAt: string;
}

export interface ProjectSummary {
  id: string;
  ownerId: string;
  owner: AuthorSummary;
  title: string;
  summary: string;
  category: string;
  visibility: 'public' | 'team';
  status: 'active' | 'completed' | 'archived';
  repositoryLabel: string;
  coverUrl: string | null;
  membersCount: number;
  milestonesTotal: number;
  milestonesCompleted: number;
  viewerRole: 'lead' | 'contributor' | 'mentor' | 'none';
  createdAt: string;
}

export interface ProjectMember {
  projectId: string;
  userId: string;
  role: 'lead' | 'contributor' | 'mentor';
  joinedAt: string;
  profile: AuthorSummary;
}

export interface ProjectMilestone {
  id: string;
  projectId: string;
  title: string;
  dueDate: string | null;
  isCompleted: boolean;
  createdAt: string;
}

export interface ProjectSubmission {
  id: string;
  projectId: string;
  submittedBy: string;
  submitter: AuthorSummary;
  artifactUrl: string;
  notes: string;
  status: 'submitted' | 'reviewed' | 'approved';
  createdAt: string;
}

export interface ProjectWorkspace {
  project: ProjectSummary;
  members: ProjectMember[];
  milestones: ProjectMilestone[];
  submissions: ProjectSubmission[];
}

export type BibleTranslation = 'BSB' | 'WEB' | 'KJV' | 'ASV';

export interface BibleBookMeta {
  name: string;
  slug: string;
  usfm: string;
  chapters: number;
  testament: 'old' | 'new';
  subtitle: string;
}

export interface BibleVerse {
  verse: number;
  text: string;
  heading?: string;
}

export interface BibleAudioTrack {
  id: string;
  label: string;
  url: string;
}

export interface BibleChapterPassage {
  bookName: string;
  bookSlug: string;
  usfm: string;
  chapter: number;
  translation: BibleTranslation;
  translationName: string;
  heading: string;
  verses: BibleVerse[];
  isFullScripture: boolean;
  audioDurationLabel: string;
  audioTracks: BibleAudioTrack[];
  audioSourceLabel: string | null;
  sourceLabel: string;
}

export interface BiblePlanDayReading {
  day: number;
  book: string;
  chapter: number;
  summary: string;
}

export interface BibleReadingPlan {
  id: string;
  slug: string;
  title: string;
  description: string;
  totalDays: number;
  category: string;
  minutesPerDay: number;
  participantsCount: number;
  dailyReadings: BiblePlanDayReading[];
  progress: {
    currentDay: number;
    completedDays: number[];
    updatedAt: string;
  } | null;
}

export interface BibleBookmark {
  id: string;
  userId: string;
  bookName: string;
  chapter: number;
  verse: number | null;
  translation: BibleTranslation;
  excerpt: string;
  createdAt: string;
}

export interface BibleNote {
  id: string;
  userId: string;
  bookName: string;
  chapter: number;
  verse: number | null;
  noteText: string;
  createdAt: string;
  updatedAt: string;
}

export interface BibleHistoryEntry {
  id: string;
  userId: string;
  bookName: string;
  chapter: number;
  translation: BibleTranslation;
  readAt: string;
}

export type ResourceFormat = 'pdf' | 'guide' | 'kit' | 'deck';
export type ResourceCategory = 'stem' | 'kits' | 'faith' | 'educator';

export interface ResourceItem {
  id: string;
  authorId: string | null;
  authorName: string;
  title: string;
  summary: string;
  category: ResourceCategory;
  categoryLabel: string;
  format: ResourceFormat;
  formatDetail: string;
  fileUrl: string | null;
  ageGroup: string;
  contentMarkdown: string;
  viewerHasSaved: boolean;
  createdAt: string;
}

export interface ProfileSavedEntry {
  id: string;
  itemType: 'post' | 'video' | 'resource' | 'bible';
  title: string;
  subtitle: string;
  targetPath: string;
  savedAt: string;
}

export interface ProfileNetworkEntry {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  primaryRole: PrimaryRole;
  isMutual: boolean;
  isFollowing: boolean;
}

export interface ProfileBundle {
  profile: UserProfile;
  followersCount: number;
  followingCount: number;
  projectsCount: number;
  postsCount?: number;
  viewerIsFollowing: boolean;
  viewerHasBlocked: boolean;
  posts: FeedPost[];
  savedItems: ProfileSavedEntry[];
  achievements: ArcadeAchievement[];
  network: ProfileNetworkEntry[];
  isLive: boolean;
}

export interface BlockedAccountEntry {
  blockedId: string;
  username: string;
  displayName: string;
  blockedAt: string;
}

export interface SupportTicketItem {
  id: string;
  userId: string;
  topic: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
  updatedAt?: string;
  moderatorNotes?: string;
}

export interface SafetyReportItem {
  id: string;
  reporterId: string;
  targetType: 'post' | 'comment' | 'video' | 'user' | 'community' | 'message' | 'general';
  targetId: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}



