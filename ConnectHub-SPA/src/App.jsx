// src/App.jsx — Router shell with lazy-loaded routes for all screens
// BUG-10 FIX: ErrorBoundary wraps Routes
// POLISH-15 FIX: /onboarding route added
// POLISH-18 FIX: /trending redirects to /feed?filter=trending (no duplicate page)
// SPRINT-21 FIX: AdminGuard import moved to top-level (was after lazy declarations)

// SECTION-2 FIX (Sep 2026): Wire push notifications lifecycle after auth
import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import SplashScreen from './components/common/SplashScreen';
import { useAuth } from './hooks/useAuth';
import { initPushNotifications } from './services/push-notifications-service';
// Sprint 20/21: AdminGuard + BoostListingModal — Firestore isAdmin role guard
import { AdminGuard } from './pages/marketplace/MarketplaceExtensions';
import { isStaffMember } from './config/staffRoles';
// 404 page — replaces wildcard Navigate redirect
import NotFoundPage from './pages/misc/NotFoundPage';

// ── LEGAL: Terms of Service & Privacy Policy (May 2026)
const TermsPage        = lazy(() => import('./pages/legal/TermsPage'));
const PrivacyPage      = lazy(() => import('./pages/legal/PrivacyPage'));
// ── BETA FIX (Jun 2026): About, Contact, Cookie Policy pages
const AboutPage        = lazy(() => import('./pages/legal/AboutPage'));
const ContactPage      = lazy(() => import('./pages/legal/ContactPage'));
const CookiePolicyPage = lazy(() => import('./pages/legal/CookiePolicyPage'));

// ── PUBLIC LANDING PAGE (AdSense-compliant, no auth required)
import LandingPage from './pages/landing/LandingPage';

// Auth Pages — Section 1 full implementation
import LoginPage           from './pages/auth/LoginPage';
import VerifyEmailPage     from './pages/auth/VerifyEmailPage';
import ForgotPasswordPage  from './pages/auth/ForgotPasswordPage';
import AccountRecoveryPage from './pages/auth/AccountRecoveryPage';

// ── BETA Jun-2026: Invite / Referral page
const InvitePage = lazy(() => import('./pages/invite/InvitePage'));

// ── BETA CRITICAL: 10 Missing Dashboards (Jun 2026)
const ConversationPage              = lazy(() => import('./pages/messages/ConversationPage'));
const VideoCallRoomPage             = lazy(() => import('./pages/videocalls/VideoCallRoomPage'));
const FollowingPage                 = lazy(() => import('./pages/profile/FollowingPage'));
// ── Meeting Rooms ──────────────────────────────────────────
const MeetingDashboardPage          = lazy(() => import('./pages/meetings/MeetingDashboardPage'));
const MeetingWaitingRoomPage        = lazy(() => import('./pages/meetings/MeetingWaitingRoomPage'));
const MeetingRoomPage               = lazy(() => import('./pages/meetings/MeetingRoomPage'));
// GAP-05 FIX (Jun 2026): WalletPage now has full implementation — dedicated file
const WalletPage                    = lazy(() => import('./pages/wallet/WalletPage'));
const NotifPreferencesPage          = lazy(() => import('./pages/missing/MissingDashboards').then(m => ({ default: m.NotificationPreferencesPage })));
const BlockedAccountsPage           = lazy(() => import('./pages/missing/MissingDashboards').then(m => ({ default: m.BlockedUsersPage })));
const OrderDetailPage               = lazy(() => import('./pages/missing/MissingDashboards').then(m => ({ default: m.OrderDetailPage })));
const CreatorAnalyticsDashboard     = lazy(() => import('./pages/missing/MissingDashboards').then(m => ({ default: m.CreatorAnalyticsDashboard })));
const AccountStatusPage             = lazy(() => import('./pages/missing/MissingDashboards').then(m => ({ default: m.AccountStatusPage })));
const DataPrivacyPage               = lazy(() => import('./pages/missing/MissingDashboards').then(m => ({ default: m.DataPrivacyPage })));

// ── NEW DASHBOARDS (Jun 2026): 7 gap-fill pages ──────────────────────────
const SignupPage                    = lazy(() => import('./pages/auth/SignupPage'));
const StoryViewerPage               = lazy(() => import('./pages/stories/StoryViewerPage'));
const FeedbackPage                  = lazy(() => import('./pages/misc/FeedbackPage'));
const ChangePasswordPage            = lazy(() => import('./pages/settings/AccountSecurityPages').then(m => ({ default: m.ChangePasswordPage })));
const ChangeEmailPage               = lazy(() => import('./pages/settings/AccountSecurityPages').then(m => ({ default: m.ChangeEmailPage })));
const HelpFAQPage                   = lazy(() => import('./pages/help/HelpSubPages').then(m => ({ default: m.HelpFAQPage })));
const DatingMatchCelebrationPage    = lazy(() => import('./pages/dating/DatingMatchCelebrationPage'));
const PremiumFeaturesPage           = lazy(() => import('./pages/premium/PremiumFeaturesPage'));

// ── SECTION-6: Messages new pages (May 2026)
const MessageRequestsPage      = lazy(() => import('./pages/messages/MessageRequestsPage'));
const ArchivedConversationsPage = lazy(() => import('./pages/messages/ArchivedConversationsPage'));
const GroupChatCreatePage      = lazy(() => import('./pages/messages/GroupChatCreatePage'));

// ── SECTION-7: Notifications new pages (May 2026)
const ActivitySummaryPage         = lazy(() => import('./pages/notifications/ActivitySummaryPage'));
const NotificationQuietHoursPage  = lazy(() => import('./pages/notifications/NotificationQuietHoursPage'));

// New Dashboard Pages (lazy loaded)
const PostDetailPage       = lazy(() => import('./pages/post/PostDetailPage'));
const HashtagPage          = lazy(() => import('./pages/hashtag/HashtagPage'));
const FollowersPage        = lazy(() => import('./pages/profile/FollowersPage'));
const DatingMatchesPage    = lazy(() => import('./pages/dating/DatingMatchesPage'));
const NewMessagePage       = lazy(() => import('./pages/messages/NewMessagePage'));
const GroupDetailPage      = lazy(() => import('./pages/groups/GroupDetailPage'));
// ── SECTION-10: Groups new pages (May 2026)
const GroupCreatePage      = lazy(() => import('./pages/groups/GroupCreatePage'));
const GroupMembersPage     = lazy(() => import('./pages/groups/GroupSubPages').then(m => ({ default: m.GroupMembersPage })));
const GroupSettingsPage    = lazy(() => import('./pages/groups/GroupSubPages').then(m => ({ default: m.GroupSettingsPage })));
const GroupMediaPage       = lazy(() => import('./pages/groups/GroupSubPages').then(m => ({ default: m.GroupMediaPage })));
const GroupRulesPage       = lazy(() => import('./pages/groups/GroupSubPages').then(m => ({ default: m.GroupRulesPage })));
const GroupAnalyticsPage   = lazy(() => import('./pages/groups/GroupSubPages').then(m => ({ default: m.GroupAnalyticsPage })));
const GroupPollsPage       = lazy(() => import('./pages/groups/GroupSubPages').then(m => ({ default: m.GroupPollsPage })));
const GroupJoinPage        = lazy(() => import('./pages/groups/GroupSubPages').then(m => ({ default: m.GroupJoinPage })));
// ── SECTION-11: Events new pages (May 2026)
const EventDetailPage      = lazy(() => import('./pages/events/EventDetailPage'));
const EventCreatePage      = lazy(() => import('./pages/events/EventCreatePage'));
const EventAttendeesPage   = lazy(() => import('./pages/events/EventAttendeesPage'));
const MyEventsPage         = lazy(() => import('./pages/events/EventSubPages').then(m => ({ default: m.MyEventsPage })));
const EventTicketsPage     = lazy(() => import('./pages/events/EventSubPages').then(m => ({ default: m.EventTicketsPage })));
const EventCheckInPage     = lazy(() => import('./pages/events/EventSubPages').then(m => ({ default: m.EventCheckInPage })));
const EventRecapPage       = lazy(() => import('./pages/events/EventSubPages').then(m => ({ default: m.EventRecapPage })));
const ProductDetailPage    = lazy(() => import('./pages/marketplace/ProductDetailPage'));
const MyOrdersPage         = lazy(() => import('./pages/marketplace/MyOrdersPage'));
const SellerDashboardPage  = lazy(() => import('./pages/marketplace/SellerDashboardPage'));
const AdminDashboardPage      = lazy(() => import('./pages/admin/AdminDashboardPage'));
import DevRuntimeBridge from './components/layout/DevRuntimeBridge';
const AdminTeamPage           = lazy(() => import('./pages/admin/AdminTeamPage'));
const AdminHRPage             = lazy(() => import('./pages/admin/AdminHRPage'));
const AdminDevStudioPage      = lazy(() => import('./pages/admin/AdminDevStudioPage'));
const ConnectHubPage          = lazy(() => import('./pages/connect/ConnectHubPage'));
const SoapboxPage             = lazy(() => import('./pages/soapbox/SoapboxPage'));
const AdminMarketingPage      = lazy(() => import('./pages/admin/AdminMarketingPage'));
const AdminFinancePage        = lazy(() => import('./pages/admin/AdminFinancePage'));
const AdminUsersPage          = lazy(() => import('./pages/admin/AdminExtraPages').then(m => ({ default: m.AdminUsersFirestorePage })));
const AdminAnnouncementsPage  = lazy(() => import('./pages/admin/AdminSubPages').then(m => ({ default: m.AdminAnnouncementsPage })));
const VerificationAdminPage   = lazy(() => import('./pages/admin/VerificationAdminPage'));
// ── LIVE STREAMING GAP FIX (Aug 2026): New admin + wallet + auth pages
const AdminStreamsMonitorPage = lazy(() => import('./pages/admin/AdminStreamsMonitorPage'));
const AdminPayoutsPage        = lazy(() => import('./pages/admin/AdminPayoutsPage'));
const BuyCoinsPage            = lazy(() => import('./pages/wallet/BuyCoinsPage'));
const StripeConnectReturnPage = lazy(() => import('./pages/wallet/StripeConnectReturnPage'));
const CreateListingPage       = lazy(() => import('./pages/marketplace/CreateListingPage'));
const BusinessAdsPage         = lazy(() => import('./pages/business/BusinessAdsPage'));
const PhoneAuthPage           = lazy(() => import('./pages/auth/PhoneAuthPage'));
const CreatorEarningsPage     = lazy(() => import('./pages/creator/CreatorExtraPages').then(m => ({ default: m.CreatorEarningsPage })));
const CreatorContentPage      = lazy(() => import('./pages/creator/CreatorExtraPages').then(m => ({ default: m.CreatorContentPage })));
const VideoCallsHistoryPage   = lazy(() => import('./pages/videocalls/VideoCallsHistoryPage'));
const TrendingPage            = lazy(() => import('./pages/trending/TrendingPage'));

// Settings sub-pages
const { PrivacySettingsPage, SecuritySettingsPage, NotificationPreferencesPage,
        BlockedUsersPage, DataSettingsPage, LinkedAccountsPage,
        LocaleSettingsPage, PaymentMethodsPage } = {
  PrivacySettingsPage: lazy(() => import('./pages/settings/SettingsSubPages').then(m => ({ default: m.PrivacySettingsPage }))),
  SecuritySettingsPage: lazy(() => import('./pages/settings/SettingsSubPages').then(m => ({ default: m.SecuritySettingsPage }))),
  NotificationPreferencesPage: lazy(() => import('./pages/settings/SettingsSubPages').then(m => ({ default: m.NotificationPreferencesPage }))),
  BlockedUsersPage: lazy(() => import('./pages/settings/SettingsSubPages').then(m => ({ default: m.BlockedUsersPage }))),
  DataSettingsPage: lazy(() => import('./pages/settings/SettingsSubPages').then(m => ({ default: m.DataSettingsPage }))),
  LinkedAccountsPage: lazy(() => import('./pages/settings/SettingsSubPages').then(m => ({ default: m.LinkedAccountsPage }))),
  LocaleSettingsPage: lazy(() => import('./pages/settings/SettingsSubPages').then(m => ({ default: m.LocaleSettingsPage }))),
  PaymentMethodsPage: lazy(() => import('./pages/settings/SettingsSubPages').then(m => ({ default: m.PaymentMethodsPage }))),
};

// Extra Settings sub-pages (Jun 2026 — contact, appearance, accessibility, activity)
const ContactInfoPage     = lazy(() => import('./pages/settings/SettingsExtraPages').then(m => ({ default: m.ContactInfoPage })));
const AppearancePage      = lazy(() => import('./pages/settings/SettingsExtraPages').then(m => ({ default: m.AppearancePage })));
const AccessibilityPage   = lazy(() => import('./pages/settings/SettingsExtraPages').then(m => ({ default: m.AccessibilityPage })));
const ActivityStatusPage  = lazy(() => import('./pages/settings/SettingsExtraPages').then(m => ({ default: m.ActivityStatusPage })));

// Creator sub-pages
const CreatorAnalyticsPage    = lazy(() => import('./pages/creator/CreatorSubPages').then(m => ({ default: m.CreatorAnalyticsPage })));
const CreatorMonetizationPage = lazy(() => import('./pages/creator/CreatorSubPages').then(m => ({ default: m.CreatorMonetizationPage })));

// Misc sub-pages
const BusinessAnalyticsPage  = lazy(() => import('./pages/misc/MiscSubPages').then(m => ({ default: m.BusinessAnalyticsPage })));
const GamingLibraryPage      = lazy(() => import('./pages/misc/MiscSubPages').then(m => ({ default: m.GamingLibraryPage })));
const GamingLeaderboardPage  = lazy(() => import('./pages/misc/MiscSubPages').then(m => ({ default: m.GamingLeaderboardPage })));
const MusicArtistPage        = lazy(() => import('./pages/misc/MiscSubPages').then(m => ({ default: m.MusicArtistPage })));
const SavedCollectionsPage   = lazy(() => import('./pages/misc/MiscSubPages').then(m => ({ default: m.SavedCollectionsPage })));
const VideoPlayerPage        = lazy(() => import('./pages/misc/MiscSubPages').then(m => ({ default: m.VideoPlayerPage })));

// ── Feed sub-pages (May 2026) + Section-2 new pages (May 2026)
const CommentThreadPage    = lazy(() => import('./pages/feed/FeedSubPages').then(m => ({ default: m.CommentThreadPage })));
const TrendingDashPage     = lazy(() => import('./pages/feed/FeedSubPages').then(m => ({ default: m.TrendingDashboardPage })));
const CreatePostPage       = lazy(() => import('./pages/feed/FeedSubPages').then(m => ({ default: m.CreatePostPage })));
const PostEditPage         = lazy(() => import('./pages/feed/FeedSubPages').then(m => ({ default: m.PostEditPage })));
const RepostWithCommentPage = lazy(() => import('./pages/feed/FeedSubPages').then(m => ({ default: m.RepostWithCommentPage })));
const ShareSheetPage       = lazy(() => import('./pages/feed/FeedSubPages').then(m => ({ default: m.ShareSheetPage })));
// ROUTE-01: Ads info page — fixes dead "Learn more" link (Sprint 2)
const AdsInfoPage          = lazy(() => import('./pages/feed/FeedSubPages').then(m => ({ default: m.AdsInfoPage })));

// ── Dating sub-pages (May 2026)
const DatingBoostPage      = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.DatingBoostPage })));
const DatingCompatPage     = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.DatingCompatPage })));
const DatingSettingsPage   = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.DatingSettingsPage })));

// ── SECTION 5: New Dating Pages (May 2026)
const DatingProfileEditPage    = lazy(() => import('./pages/dating/DatingProfileEditPage'));
const DatingProfileViewPage    = lazy(() => import('./pages/dating/DatingProfileViewPage'));
const SafetyCenterPage         = lazy(() => import('./pages/dating/SafetyCenterPage'));
const SpeedDatingPage          = lazy(() => import('./pages/dating/SpeedDatingPage'));
const DatingPreferencesDeepPage = lazy(() => import('./pages/dating/DatingPreferencesDeepPage'));

// ── Group sub-pages now loaded from proper files (Section 10 — May 2026)
// (GroupCreatePage, GroupMembersPage, GroupSettingsPage, etc. declared above)

// ── Event sub-pages are now loaded from proper files above (Section 11 — May 2026)

// ── SECTION-8: Profile new pages (May 2026)
const ProfileEditPage          = lazy(() => import('./pages/profile/ProfileEditPage'));
const ProfileInsightsPage      = lazy(() => import('./pages/profile/ProfileInsightsPage'));
const ProfileVerifyRequestPage = lazy(() => import('./pages/profile/ProfileVerifyRequestPage'));

// ── Music sub-pages (May 2026)
const AlbumDetailPage      = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.AlbumDetailPage })));
const PlaylistPage         = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.PlaylistPage })));
const PlaylistCreatePage   = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.PlaylistCreatePage })));

// ── Media sub-pages (May 2026)
const PhotoGalleryPage     = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.PhotoGalleryPage })));
const MediaUploadPage      = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.MediaUploadPage })));
const MediaLibraryPage     = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.MediaLibraryPage })));

// ── Gaming sub-pages (May 2026)
const GameDetailPage       = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.GameDetailPage })));
const TournamentPage       = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.TournamentPage })));

// ── Video Call sub-pages (May 2026)
const CallSetupPage        = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.CallSetupPage })));
const ActiveCallPage       = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.ActiveCallPage })));

// ── AR/VR sub-pages (May 2026)
const ARFilterPreviewPage  = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.ARFilterPreviewPage })));
const VRViewerPage         = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.VRViewerPage })));

// ── Premium sub-pages (May 2026)
const PremiumCheckoutPage  = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.PremiumCheckoutPage })));
const SubscriptionManagePage = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.SubscriptionManagePage })));

// ── Help sub-pages (May 2026)
const SupportTicketPage    = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.SupportTicketPage })));

// ── Saved sub-pages (May 2026)
const CollectionPage       = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.CollectionPage })));
const CollectionCreatePage = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.CollectionCreatePage })));

// ── Marketplace extras (May 2026)
const CartPage             = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.CartPage })));
const ListingBoostPage     = lazy(() => import('./pages/marketplace/ListingBoostPage'));
// ── Marketplace Sprint 25 — Section 12 fixes (May 2026)
const CheckoutPage         = lazy(() => import('./pages/marketplace/CheckoutPage'));
const SellerKYCPage        = lazy(() => import('./pages/marketplace/SellerKYCPage'));
const WriteReviewPage      = lazy(() => import('./pages/marketplace/WriteReviewPage'));
const ReturnsPage          = lazy(() => import('./pages/marketplace/ReturnsPage'));

// ── Friends extras (May 2026)
const ContactImportPage    = lazy(() => import('./pages/misc/RemainingDashboards').then(m => ({ default: m.ContactImportPage })));

// ── NEW Jun 2026: 4 missing beta-readiness dashboards ──────────────────────
const BetaDashboardPage    = lazy(() => import('./pages/beta/BetaDashboardPage'));
const BetaWelcomePage      = lazy(() => import('./pages/beta/BetaWelcomePage'));
const WhatsNewPage         = lazy(() => import('./pages/misc/WhatsNewPage'));
const ProfileSetupPage     = lazy(() => import('./pages/profile/ProfileSetupPage'));
const PushNotificationsPage = lazy(() => import('./pages/settings/PushNotificationsPage'));

// ── BETA CRITICAL: 4 New Dashboards (Jun 2026)
const DatingChatPage       = lazy(() => import('./pages/dating/DatingChatPage'));
const DeleteAccountPage    = lazy(() => import('./pages/settings/DeleteAccountPage'));
const ReportPage           = lazy(() => import('./pages/misc/ReportPage'));
const AdminAnalyticsPage        = lazy(() => import('./pages/admin/AdminAnalyticsPage'));
const AdminBetaFeedbackPage     = lazy(() => import('./pages/admin/AdminExtraPages').then(m => ({ default: m.AdminBetaFeedbackPage })));
const AdminContentModerationPage = lazy(() => import('./pages/admin/AdminExtraPages').then(m => ({ default: m.AdminContentModerationPage })));
const AdminUsersFirestorePage   = lazy(() => import('./pages/admin/AdminExtraPages').then(m => ({ default: m.AdminUsersFirestorePage })));

// Onboarding (POLISH-15)
const OnboardingPage = lazy(() => import('./pages/onboarding/OnboardingPage'));

// Main App Pages (lazy loaded)
const FeedPage          = lazy(() => import('./pages/feed/FeedPage'));
const StoriesPage       = lazy(() => import('./pages/stories/StoriesPage'));
// ── SECTION-3: Story sub-pages ──────────────────────────────────────────────
const StoryCreatePage     = lazy(() => import('./pages/stories/StoryCreatePage'));
// ── SECTION-4B: Live Q&A + Gifts Leaderboard ────────────────────────────────
const LiveQAPage              = lazy(() => import('./pages/live/LiveQAPage'));
const LiveGiftsLeaderboardPage = lazy(() => import('./pages/live/LiveGiftsLeaderboardPage'));
const StoryAnalyticsPage  = lazy(() => import('./pages/stories/StoryAnalyticsPage'));
const StoryHighlightsPage = lazy(() => import('./pages/stories/StoryHighlightsPage'));
const StoryArchivePage    = lazy(() => import('./pages/stories/StoryArchivePage'));
const LivePage          = lazy(() => import('./pages/live/LivePage'));

// Live sub-pages (LIVE-BUG-01 through LIVE-BUG-10 fixes)
const LiveSetupPage          = lazy(() => import('./pages/live/LiveSetupPage'));
const LiveWatchPage          = lazy(() => import('./pages/live/LiveWatchPage'));
const LiveMonetizationPage   = lazy(() => import('./pages/live/LiveMonetizationPage'));
const LiveModerationPage     = lazy(() => import('./pages/live/LiveModerationPage'));
const LiveSchedulePage       = lazy(() => import('./pages/live/LiveSchedulePage'));
const LiveAnalyticsPage      = lazy(() => import('./pages/live/LiveAnalyticsPage'));
// SECTION-4 NEW: Three missing dashboard pages
const LiveCohostPage         = lazy(() => import('./pages/live/LiveCohostPage'));
const LiveClipsPage          = lazy(() => import('./pages/live/LiveClipsPage'));
const LiveCategoriesPage     = lazy(() => import('./pages/live/LiveCategoriesPage'));
// BUG-04 FIX: New page — bell icon on /live now has a destination
const LiveNotificationsPage  = lazy(() => import('./pages/live/LiveNotificationsPage'));
// BUG-05 FIX: New page — clip cards on /live now have a destination
const ClipViewerPage         = lazy(() => import('./pages/live/ClipViewerPage'));
// REC-6.10: VOD replay page
const LiveVODPage            = lazy(() => import('./pages/live/LiveVODPage'));
const GroupsPage        = lazy(() => import('./pages/groups/GroupsPage'));
const MessagesPage      = lazy(() => import('./pages/messages/MessagesPage'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'));
const ProfilePage       = lazy(() => import('./pages/profile/ProfilePage'));
const FriendsPage       = lazy(() => import('./pages/friends/FriendsPage'));
const FriendFindPage    = lazy(() => import('./pages/friends/FriendFindPage'));
const FriendNearbyPage  = lazy(() => import('./pages/friends/FriendNearbyPage'));
const FriendBirthdaysPage = lazy(() => import('./pages/friends/FriendBirthdaysPage'));
const DatingPage        = lazy(() => import('./pages/dating/DatingPage'));
const EventsPage        = lazy(() => import('./pages/events/EventsPage'));
const GamingPage        = lazy(() => import('./pages/gaming/GamingPage'));
const MarketplacePage      = lazy(() => import('./pages/marketplace/MarketplacePage'));
const SellerProfilePage    = lazy(() => import('./pages/marketplace/SellerProfilePage'));
const KYCAdminPage         = lazy(() => import('./pages/admin/KYCAdminPage'));
// Sprint 21: /admin/reports — Report moderation page (guarded by AdminGuard)
const ReportsAdminPage     = lazy(() => import('./pages/admin/ReportsAdminPage'));
const MediaHubPage      = lazy(() => import('./pages/mediahub/MediaHubPage'));
const MusicPage         = lazy(() => import('./pages/music/MusicPage'));
const PodcastPage       = lazy(() => import('./pages/music/PodcastPage'));
const PodcastStudioPage = lazy(() => import('./pages/music/PodcastStudioPage'));
const VideoCallsPage    = lazy(() => import('./pages/videocalls/VideoCallsPage'));
const ARVRPage          = lazy(() => import('./pages/arvr/ARVRPage'));
const SavedPage         = lazy(() => import('./pages/saved/SavedPage'));
const SearchPage        = lazy(() => import('./pages/search/SearchPage'));
const SettingsPage      = lazy(() => import('./pages/settings/SettingsPage'));
const BusinessPage      = lazy(() => import('./pages/business/BusinessPage'));
const CreatorPage       = lazy(() => import('./pages/creator/CreatorPage'));
const HelpPage          = lazy(() => import('./pages/help/HelpPage'));
const MenuPage          = lazy(() => import('./pages/menu/MenuPage'));
const PremiumPage       = lazy(() => import('./pages/premium/PremiumPage'));

function PageLoader() {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'100dvh', background:'#0a0818', padding:'40px', flexDirection:'column', gap:'16px' }}>
      <div style={{ width:'40px', height:'40px', borderRadius:'50%', border:'3px solid rgba(255,255,255,0.1)', borderTopColor:'#6366f1', animation:'spin 0.8s linear infinite' }} />
      <span style={{ color:'#94a3b8', fontSize:'14px' }}>Loading...</span>
    </div>
  );
}

// BUG-10 FIX: Error Boundary with automatic stale-chunk deploy recovery
class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info);
    const msg = String(error?.message || error || '');
    if (/dynamically imported module|ChunkLoadError|Loading chunk|MIME type/i.test(msg)) {
      try {
        const last = Number(sessionStorage.getItem('lynk_global_chunk_reload') || 0);
        if (Date.now() - last > 10000) {
          sessionStorage.setItem('lynk_global_chunk_reload', String(Date.now()));
          if ('caches' in window) {
            caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).finally(() => window.location.reload());
          } else { window.location.reload(); }
        }
      } catch {}
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', minHeight:'100dvh', background:'#0a0a18', padding:'32px', textAlign:'center' }}>
          <div style={{ fontSize:64, marginBottom:16 }}>⚠️</div>
          <h2 style={{ color:'#f1f5f9', fontSize:22, fontWeight:800, marginBottom:8 }}>Something went wrong</h2>
          <p style={{ color:'#64748b', fontSize:14, marginBottom:24, maxWidth:300 }}>An unexpected error occurred. Please try returning to the home screen.</p>
          <button onClick={() => {
            if ('caches' in window) {
              caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).finally(() => { window.location.href='/feed'; });
            } else { this.setState({ hasError:false, error:null }); window.location.href='/feed'; }
          }}
            style={{ background:'linear-gradient(135deg,#6366f1,#ec4899)', border:'none', borderRadius:14, padding:'12px 28px', color:'white', fontSize:15, fontWeight:700, cursor:'pointer' }}>
            🏠 Reload &amp; Return Home
          </button>
          {this.state.error && (
            <pre style={{ marginTop:24, color:'#ef4444', fontSize:11, textAlign:'left', maxWidth:'90vw', overflowX:'auto', background:'rgba(239,68,68,0.08)', padding:12, borderRadius:8 }}>
              {this.state.error.toString()}
            </pre>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}

// ONBOARDING-GATE FIX: PrivateRoute now also redirects new users to /onboarding
// if their profile has onboardingComplete === false (set by useAuth on first login)
import useAppStore from './store/useAppStore';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  const userProfile = useAppStore((s) => s.userProfile);
  if (loading) return <SplashScreen />;
  if (!user) return <Navigate to="/login" replace />;
  // Redirect new users to onboarding if not yet complete
  if (userProfile !== null && userProfile !== undefined && userProfile.onboardingComplete === false) {
    return <Navigate to="/onboarding" replace />;
  }
  return children;
}

// SmartRoot: shows LandingPage for unauthenticated visitors (AdSense review),
// redirects ADMIN users → /admin, regular users → /feed.
// BLACK-SCREEN-FIX: Do NOT block on userProfile===undefined. The Zustand store
// initialises userProfile as undefined, causing an infinite SplashScreen if
// Firestore is slow or fails. We redirect to /feed immediately once Firebase
// auth resolves. The admin check is opportunistic — if the profile is already
// in the store we use it; otherwise the admin navigates to /admin manually.
function SmartRoot() {
  const { user, loading } = useAuth();
  const userProfile = useAppStore((s) => s.userProfile);
  if (loading) return <SplashScreen />;
  if (!user) return <LandingPage />;
  // ── STAFF/ADMIN AUTO-REDIRECT (opportunistic — only if profile already loaded) ──
  if (isStaffMember(userProfile)) {
    return <Navigate to="/admin" replace />;
  }
  // Go straight to /feed — never block on Firestore profile loading.
  return <Navigate to="/feed" replace />;
}

export default function App() {
  // Capture ?ref= marketing referral code and ?staffInvite= onboarding token on landing
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get('ref');
      if (ref && ref.trim().length >= 4 && ref.trim().length <= 64) {
        localStorage.setItem('lynk_ref_code', ref.trim());
      }
      const staffTok = params.get('staffInvite');
      if (staffTok && staffTok.trim().length >= 12) {
        localStorage.setItem('lynk_staff_invite', staffTok.trim());
      }
    } catch {}
  }, []);

  // BLACK-SCREEN-FIX: Removed the top-level useAuth() loading gate.
  // SECTION-2 FIX (Sep 2026 — D1): Init push notifications + claim pending staff onboarding invite once authenticated.
  const { user } = useAuth();
  useEffect(() => {
    if (user) {
      initPushNotifications().catch((err) =>
        console.warn('[App] Push notification init failed (non-fatal):', err)
      );
      const pendingStaffTok = (() => { try { return localStorage.getItem('lynk_staff_invite'); } catch { return null; } })();
      if (pendingStaffTok) {
        (async () => {
          try {
            const idTok = await user.getIdToken();
            const api = (import.meta.env.VITE_API_BASE_URL || 'https://api.lynkapp.net/api/v1').replace(/\/$/, '');
            const r = await fetch(`${api}/admin-team/accept-invite`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idTok}` },
              body: JSON.stringify({ token: pendingStaffTok }),
            });
            if (r.ok) {
              try { localStorage.removeItem('lynk_staff_invite'); } catch {}
              await user.getIdToken(true);
              window.location.href = '/admin';
            }
          } catch {}
        })();
      }
    }
  }, [user]);

  return (
    <ErrorBoundary>
      <DevRuntimeBridge />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* ── PUBLIC LANDING PAGE — no auth required, AdSense-compliant ── */}
          <Route path="/" element={<SmartRoot />} />

          {/* Public auth routes — Section 1 */}
          <Route path="/login"            element={<LoginPage />} />
          <Route path="/verify-email"     element={<VerifyEmailPage />} />
          <Route path="/forgot-password"  element={<ForgotPasswordPage />} />
          <Route path="/account-recovery" element={<AccountRecoveryPage />} />

          {/* Onboarding — public but only reachable after sign-up */}
          <Route path="/onboarding" element={<OnboardingPage />} />

          {/* ── LEGAL: Public routes — no auth required (May 2026) */}
          <Route path="/terms"         element={<TermsPage />} />
          <Route path="/privacy"       element={<PrivacyPage />} />
          {/* BETA FIX (Jun 2026): About, Contact, Cookie Policy — required for beta trust + GDPR */}
          <Route path="/about"         element={<AboutPage />} />
          <Route path="/contact"       element={<ContactPage />} />

          {/* ── NEW Jun 2026: Missing dashboards added for beta readiness ── */}
          <Route path="/beta"                        element={<BetaDashboardPage />} />
          <Route path="/beta/welcome"                element={<BetaWelcomePage />} />
          <Route path="/whats-new"                   element={<WhatsNewPage />} />
          <Route path="/cookie-policy" element={<CookiePolicyPage />} />

          {/* ── LIVE STREAMING GAP FIX: Auth route for phone auth (public) */}
          <Route path="/auth/phone" element={<PhoneAuthPage />} />
          {/* ── SOAPBOX PUBLIC SHARE LINK — viewable even without login when visibility === 'public' */}
          <Route path="/soapbox/public/:id" element={<SoapboxPage publicView />} />
          <Route path="/soapbox/public"     element={<SoapboxPage publicView />} />

          {/* Protected app shell — pathless layout so sub-routes stay at /feed, /messages, etc. */}
          <Route element={<PrivateRoute><AppShell /></PrivateRoute>}>
            <Route path="feed"          element={<FeedPage />} />
            <Route path="soapbox"       element={<SoapboxPage />} />
            <Route path="soapbox/:id"   element={<SoapboxPage />} />
            <Route path="stories"           element={<StoriesPage />} />
            {/* SECTION-3: Story sub-pages */}
            <Route path="stories/create"    element={<StoryCreatePage />} />
            <Route path="stories/analytics" element={<StoryAnalyticsPage />} />
            <Route path="stories/highlights" element={<StoryHighlightsPage />} />
            <Route path="stories/archive"   element={<StoryArchivePage />} />
            <Route path="live"              element={<ConnectHubPage initialTab="live" />} />
            {/* LIVE-BUG-01-10 FIXES: new live sub-routes */}
            <Route path="live/setup"        element={<LiveSetupPage />} />
            <Route path="live/watch/:streamId" element={<LiveWatchPage />} />
            <Route path="live/monetization" element={<LiveMonetizationPage />} />
            <Route path="live/moderation"   element={<LiveModerationPage />} />
            <Route path="live/schedule"     element={<LiveSchedulePage />} />
            <Route path="live/analytics"    element={<LiveAnalyticsPage />} />
            {/* SECTION-4 NEW: Co-host, clips manager, categories browser */}
            <Route path="live/cohost"       element={<LiveCohostPage />} />
            <Route path="live/clips"        element={<LiveClipsPage />} />
            <Route path="live/categories"   element={<LiveCategoriesPage />} />
            {/* BUG-04 FIX: /live/notifications — bell icon destination */}
            <Route path="live/notifications" element={<LiveNotificationsPage />} />
            {/* BUG-05 FIX: /clips/:clipId — trending clips destination */}
            <Route path="clips/:clipId"      element={<ClipViewerPage />} />
            {/* REC-6.10: /live/vod/:id — VOD replay */}
            <Route path="live/vod/:id"       element={<LiveVODPage />} />
            {/* SECTION-4B: Q&A session + Gifts leaderboard */}
            <Route path="live/qa/:streamId"     element={<LiveQAPage />} />
            <Route path="live/gifts/:streamId"  element={<LiveGiftsLeaderboardPage />} />
            {/* CRITICAL-FIX Jun-2026: /trending now renders TrendingPage — was incorrectly redirecting to feed */}
            <Route path="trending"      element={<TrendingPage />} />
            <Route path="groups"        element={<GroupsPage />} />
            <Route path="messages"      element={<ConnectHubPage initialTab="chats" />} />
            {/* FIX: messages/:id must open ConversationPage, not MessagesPage */}
            <Route path="messages/:id"  element={<ConversationPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile"       element={<ProfilePage />} />
            <Route path="profile/:uid"  element={<ProfilePage />} />
            <Route path="friends"       element={<FriendsPage />} />
            <Route path="dating"        element={<DatingPage />} />
            <Route path="events"        element={<EventsPage />} />
            <Route path="gaming"        element={<GamingPage />} />
            <Route path="marketplace"              element={<MarketplacePage />} />
            <Route path="marketplace/seller/:name" element={<SellerProfilePage />} />
            <Route path="admin/kyc"                element={<AdminGuard section="kyc"><KYCAdminPage /></AdminGuard>} />
            <Route path="admin/reports"            element={<AdminGuard section="reports"><ReportsAdminPage /></AdminGuard>} />
            <Route path="media"         element={<MediaHubPage />} />
            <Route path="music"         element={<MusicPage />} />
            <Route path="music/podcasts"        element={<PodcastPage />} />
            <Route path="music/podcasts/studio" element={<PodcastStudioPage />} />
            <Route path="videocalls"    element={<ConnectHubPage initialTab="calls" />} />
            {/* ROUTE-FIX Jun-2026: /livestream removed — duplicate of /live; kept only for legacy deep-links */}
            <Route path="livestream"    element={<Navigate to="/live" replace />} />
            <Route path="arvr"          element={<ARVRPage />} />
            <Route path="saved"         element={<SavedPage />} />
            <Route path="search"        element={<SearchPage />} />
            <Route path="settings"      element={<SettingsPage />} />
            <Route path="business"      element={<BusinessPage />} />
            <Route path="creator"       element={<CreatorPage />} />
            <Route path="help"          element={<HelpPage />} />
            <Route path="menu"          element={<MenuPage />} />
            <Route path="premium"       element={<PremiumPage />} />

            {/* ── NEW DASHBOARD ROUTES ── */}
            {/* CRITICAL-FIX: post/create MUST be before post/:id so the literal
                path "create" is not swallowed by the dynamic :id param.
                Moved here from the "REMAINING DASHBOARD ROUTES" block to ensure
                React Router always matches it before the dynamic route. */}
            <Route path="post/create"           element={<CreatePostPage />} />
            {/* Post Detail */}
            <Route path="post/:id"              element={<PostDetailPage />} />
            {/* Hashtag feed */}
            <Route path="hashtag/:tag"          element={<HashtagPage />} />
            {/* Profile followers/following */}
            <Route path="profile/:uid/followers"  element={<FollowersPage />} />
            <Route path="profile/:uid/following"  element={<FollowingPage />} />
            {/* Dating matches */}
            <Route path="dating/matches"        element={<DatingMatchesPage />} />
            {/* New message compose */}
            <Route path="messages/new"          element={<NewMessagePage />} />
            {/* Group detail */}
            <Route path="groups/:id"            element={<GroupDetailPage />} />
            {/* Event detail */}
            <Route path="events/:id"            element={<EventDetailPage />} />
            {/* Marketplace detail pages */}
            <Route path="marketplace/listing/create"  element={<CreateListingPage />} />
            <Route path="marketplace/product/:id"     element={<ProductDetailPage />} />
            <Route path="marketplace/orders"          element={<MyOrdersPage />} />
            <Route path="marketplace/seller/dashboard" element={<SellerDashboardPage />} />
            {/* Admin home dashboard + scoped role sub-pages */}
            <Route path="admin"                       element={<AdminGuard section="overview"><AdminDashboardPage /></AdminGuard>} />
            <Route path="admin/team"                  element={<AdminGuard section="team"><AdminTeamPage /></AdminGuard>} />
            <Route path="admin/hr"                    element={<AdminGuard section="hr"><AdminHRPage /></AdminGuard>} />
            <Route path="admin/dev"                   element={<AdminGuard section="dev"><AdminDevStudioPage /></AdminGuard>} />
            <Route path="admin/marketing"             element={<AdminGuard section="marketing"><AdminMarketingPage /></AdminGuard>} />
            <Route path="admin/finance"               element={<AdminGuard section="finance"><AdminFinancePage /></AdminGuard>} />
            {/* /admin/users — Firestore live version replaces hardcoded dummy data */}
            <Route path="admin/users"                 element={<AdminGuard section="users"><AdminUsersFirestorePage /></AdminGuard>} />
            <Route path="admin/announcements"         element={<AdminGuard section="announcements"><AdminAnnouncementsPage /></AdminGuard>} />
            <Route path="admin/verification"          element={<AdminGuard section="verification"><VerificationAdminPage /></AdminGuard>} />
            {/* NEW Jun 2026: Beta feedback review + content moderation */}
            <Route path="admin/beta-feedback"         element={<AdminGuard section="beta-feedback"><AdminBetaFeedbackPage /></AdminGuard>} />
            <Route path="admin/content"               element={<AdminGuard section="content"><AdminContentModerationPage /></AdminGuard>} />
            {/* Settings sub-pages */}
            <Route path="settings/privacy"      element={<PrivacySettingsPage />} />
            <Route path="settings/security"     element={<SecuritySettingsPage />} />
            <Route path="settings/notifications" element={<NotificationPreferencesPage />} />
            <Route path="settings/blocked"      element={<BlockedUsersPage />} />
            <Route path="settings/data"         element={<DataSettingsPage />} />
            <Route path="settings/linked-accounts" element={<LinkedAccountsPage />} />
            <Route path="settings/locale"       element={<LocaleSettingsPage />} />
            <Route path="settings/contact"      element={<ContactInfoPage />} />
            <Route path="settings/appearance"   element={<AppearancePage />} />
            <Route path="settings/accessibility" element={<AccessibilityPage />} />
            <Route path="settings/activity"     element={<ActivityStatusPage />} />
            <Route path="settings/payments"     element={<PaymentMethodsPage />} />
            {/* Creator sub-pages */}
            <Route path="creator/analytics"     element={<CreatorAnalyticsPage />} />
            <Route path="creator/monetization"  element={<CreatorMonetizationPage />} />
            <Route path="creator/earnings"      element={<CreatorEarningsPage />} />
            <Route path="creator/content"       element={<CreatorContentPage />} />
            {/* Business analytics */}
            <Route path="business/analytics"    element={<BusinessAnalyticsPage />} />
            <Route path="business/ads"          element={<BusinessAdsPage />} />
            {/* Gaming sub-pages */}
            <Route path="gaming/library"        element={<GamingLibraryPage />} />
            <Route path="gaming/leaderboard"    element={<GamingLeaderboardPage />} />
            {/* Music artist */}
            <Route path="music/artist/:id"      element={<MusicArtistPage />} />
            {/* Saved collections */}
            <Route path="saved/collections"     element={<SavedCollectionsPage />} />
            {/* Media video player */}
            <Route path="video/:id"             element={<VideoPlayerPage />} />

            {/* ── NEW REMAINING DASHBOARD ROUTES (May 2026) ── */}
            {/* Feed — Section 2 (May 2026) */}
            {/* NOTE: post/create has been moved earlier (before post/:id) — see above */}
            <Route path="post/:id/comments"     element={<CommentThreadPage />} />
            <Route path="post/:id/edit"         element={<PostEditPage />} />
            <Route path="post/:id/repost"       element={<RepostWithCommentPage />} />
            <Route path="post/:id/share"        element={<ShareSheetPage />} />
            <Route path="trending/dashboard"    element={<TrendingDashPage />} />
            {/* ROUTE-01: /ads/info — About Ads info page (Sprint 2) */}
            <Route path="ads/info"              element={<AdsInfoPage />} />

            {/* Dating */}
            <Route path="dating/boost"          element={<DatingBoostPage />} />
            <Route path="dating/compat/:uid"    element={<DatingCompatPage />} />
            <Route path="dating/settings"       element={<DatingSettingsPage />} />
            {/* SECTION 5 NEW — May 2026 */}
            <Route path="dating/profile/edit"   element={<DatingProfileEditPage />} />
            <Route path="dating/profile/:uid"   element={<DatingProfileViewPage />} />
            <Route path="dating/safety"         element={<SafetyCenterPage />} />
            <Route path="dating/speed"          element={<SpeedDatingPage />} />
            <Route path="dating/preferences"    element={<DatingPreferencesDeepPage />} />

            {/* Groups — SECTION-10 (May 2026) */}
            <Route path="groups/create"         element={<GroupCreatePage />} />
            <Route path="groups/:id/members"    element={<GroupMembersPage />} />
            <Route path="groups/:id/settings"   element={<GroupSettingsPage />} />
            <Route path="groups/:id/media"      element={<GroupMediaPage />} />
            <Route path="groups/:id/rules"      element={<GroupRulesPage />} />
            <Route path="groups/:id/analytics"  element={<GroupAnalyticsPage />} />
            <Route path="groups/:id/polls"      element={<GroupPollsPage />} />
            <Route path="groups/join/:token"    element={<GroupJoinPage />} />

            {/* Events — SECTION-11 (May 2026) */}
            <Route path="events/create"           element={<EventCreatePage />} />
            <Route path="events/mine"             element={<MyEventsPage />} />
            <Route path="events/:id/attendees"    element={<EventAttendeesPage />} />
            <Route path="events/:id/tickets"      element={<EventTicketsPage />} />
            <Route path="events/:id/checkin"      element={<EventCheckInPage />} />
            <Route path="events/:id/recap"        element={<EventRecapPage />} />

            {/* Profile — SECTION-8 (May 2026) */}
            <Route path="profile/edit"          element={<ProfileEditPage />} />
            <Route path="profile/insights"      element={<ProfileInsightsPage />} />
            <Route path="profile/verify-request" element={<ProfileVerifyRequestPage />} />

            {/* Music */}
            <Route path="music/album/:id"       element={<AlbumDetailPage />} />
            <Route path="music/playlist/:id"    element={<PlaylistPage />} />
            <Route path="music/playlist/create" element={<PlaylistCreatePage />} />

            {/* Media Hub */}
            <Route path="media/photos"          element={<PhotoGalleryPage />} />
            <Route path="media/upload"          element={<MediaUploadPage />} />
            <Route path="media/library"         element={<MediaLibraryPage />} />

            {/* Gaming */}
            <Route path="gaming/game/:id"       element={<GameDetailPage />} />
            <Route path="gaming/tournament"     element={<TournamentPage />} />

            {/* Video Calls */}
            <Route path="videocalls/new"        element={<VideoCallRoomPage />} />
            <Route path="videocalls/call/:id"   element={<VideoCallRoomPage />} />
            <Route path="videocalls/history"    element={<VideoCallsHistoryPage />} />

            {/* AR/VR */}
            <Route path="arvr/filter/:id"       element={<ARFilterPreviewPage />} />
            <Route path="arvr/vr/:id"           element={<VRViewerPage />} />

            {/* Premium */}
            <Route path="premium/checkout"      element={<PremiumCheckoutPage />} />
            <Route path="premium/manage"        element={<SubscriptionManagePage />} />

            {/* Help */}
            <Route path="help/ticket"           element={<SupportTicketPage />} />

            {/* Saved */}
            <Route path="saved/collection/:id"  element={<CollectionPage />} />
            <Route path="saved/collection/new"  element={<CollectionCreatePage />} />

            {/* Marketplace — Section 12 Sprint 25 fixes (May 2026) */}
            <Route path="cart"                          element={<CartPage />} />
            <Route path="marketplace/boost/:id"         element={<ListingBoostPage />} />
            <Route path="marketplace/checkout"          element={<CheckoutPage />} />
            <Route path="marketplace/kyc"               element={<SellerKYCPage />} />
            <Route path="marketplace/review/:orderId"   element={<WriteReviewPage />} />
            <Route path="marketplace/returns"           element={<ReturnsPage />} />
            <Route path="marketplace/returns/:orderId"  element={<ReturnsPage />} />

            {/* Friends */}
            {/* Friends sub-pages — Section 9 (May 2026) */}
            <Route path="friends/find"          element={<FriendFindPage />} />
            <Route path="friends/nearby"        element={<FriendNearbyPage />} />
            <Route path="friends/birthdays"     element={<FriendBirthdaysPage />} />

            {/* ── SECTION-6: Messages new pages (May 2026) ── */}
            <Route path="messages/requests"     element={<MessageRequestsPage />} />
            <Route path="messages/archived"     element={<ArchivedConversationsPage />} />
            <Route path="messages/group/create" element={<GroupChatCreatePage />} />

            {/* ── SECTION-7: Notifications new pages (May 2026) ── */}
            {/* FIX-N01/N02/N03/N04/N05 applied to NotificationsPage */}
            {/* Activity summary dashboard for weekly engagement digest */}
            <Route path="notifications/activity-summary" element={<ActivitySummaryPage />} />
            {/* Quiet hours setting — mute non-urgent notifications by schedule */}
            <Route path="settings/notifications/quiet-hours" element={<NotificationQuietHoursPage />} />

            {/* ── BETA CRITICAL: 4 New Routes (Jun 2026) ── */}
            {/* Dating in-app chat between matched users */}
            <Route path="dating/chat/:matchId"         element={<DatingChatPage />} />
            {/* GDPR-required account deletion flow */}
            <Route path="settings/delete-account"      element={<DeleteAccountPage />} />
            {/* Unified report flow for posts/users/comments/stories */}
            <Route path="report/:type/:id"             element={<ReportPage />} />
            {/* Admin analytics — DAU/MAU, top content, reports queue */}
            <Route path="admin/analytics"              element={<AdminGuard section="analytics"><AdminAnalyticsPage /></AdminGuard>} />
            {/* Friends contact import (was imported but had no route) */}
            <Route path="friends/import"               element={<ContactImportPage />} />

            {/* ── BETA Jun-2026: Invite / Referral page ── */}
            <Route path="invite"                       element={<InvitePage />} />

            {/* ── BETA CRITICAL: 10 Missing Routes (Jun 2026) ── */}
            <Route path="messages/conversation/:id"   element={<ConversationPage />} />
            <Route path="video-call/:roomId"           element={<VideoCallRoomPage />} />
            {/* ── Meeting Rooms ── */}
            <Route path="meetings"                     element={<ConnectHubPage initialTab="calls" />} />
            <Route path="meeting/:roomId/waiting"      element={<MeetingWaitingRoomPage />} />
            <Route path="meeting/:roomId/room"         element={<MeetingRoomPage />} />
            <Route path="wallet"                       element={<WalletPage />} />
          {/* ── LIVE STREAMING GAP FIX (Aug 2026): Wallet + Admin new routes */}
          <Route path="wallet/buy-coins"             element={<BuyCoinsPage />} />
          <Route path="wallet/connect/return"        element={<StripeConnectReturnPage />} />
          <Route path="admin/streams"                element={<AdminGuard section="streams"><AdminStreamsMonitorPage /></AdminGuard>} />
          <Route path="admin/payouts"                element={<AdminGuard section="payouts"><AdminPayoutsPage /></AdminGuard>} />
          <Route path="profile/setup"                element={<ProfileSetupPage />} />
          <Route path="settings/push-notifications"  element={<PushNotificationsPage />} />
            <Route path="notifications/preferences"   element={<NotifPreferencesPage />} />
            <Route path="settings/blocked-users"      element={<BlockedAccountsPage />} />
            <Route path="marketplace/orders/:orderId" element={<OrderDetailPage />} />
            <Route path="creator/analytics-overview"  element={<CreatorAnalyticsDashboard />} />
            <Route path="settings/account-status"     element={<AccountStatusPage />} />
            <Route path="settings/data-privacy"       element={<DataPrivacyPage />} />

            {/* ── NEW Jun-2026 GAP-FILL: 8 additional routes ── */}
            {/* Signup (public — auth page) moved to PrivateRoute shell too for in-app link */}
            <Route path="stories/view/:id"             element={<StoryViewerPage />} />
            <Route path="feedback"                     element={<FeedbackPage />} />
            <Route path="settings/change-password"     element={<ChangePasswordPage />} />
            <Route path="settings/change-email"        element={<ChangeEmailPage />} />
            <Route path="help/faq"                     element={<HelpFAQPage />} />
            <Route path="dating/match/:matchId"        element={<DatingMatchCelebrationPage />} />
            <Route path="premium/features"             element={<PremiumFeaturesPage />} />
          </Route>

          {/* Signup also accessible outside app shell */}
          <Route path="/signup" element={<SignupPage />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
