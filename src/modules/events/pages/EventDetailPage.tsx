import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FocusedShell } from '../../../components/layout/FocusedShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  SuccessBanner,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  EVENT_TRACK_OPTIONS,
  cancelEventRegistration,
  fetchEventById,
  registerEventSchema,
  registerForEvent,
} from '../../../services/eventsService';
import type { EventItem } from '../../../types/domain';

function formatDetailedWindow(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime())) return 'Date TBA';
  const datePart = start.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const startTime = start.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  const endTime = Number.isNaN(end.getTime())
    ? ''
    : end.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return endTime ? `${datePart} · ${startTime} – ${endTime}` : `${datePart} · ${startTime}`;
}

export function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const { user, profile, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [attendeeName, setAttendeeName] = useState('');
  const [trackInterest, setTrackInterest] = useState<string>(EVENT_TRACK_OPTIONS[0]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile?.displayName && !attendeeName) {
      setAttendeeName(profile.displayName);
    }
  }, [attendeeName, profile?.displayName]);

  const loadEvent = useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchEventById(eventId, user?.id ?? null);
      setEvent(res.event);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [eventId, user?.id]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setFormError(null);
    setNotice(null);

    if (isConfigured && !user) {
      navigate(`/auth/signin?next=/events/${event.id}`);
      return;
    }

    const parsed = registerEventSchema.safeParse({
      attendeeName: attendeeName || profile?.displayName || 'Jordan Cole',
      trackInterest,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check your registration details.');
      return;
    }

    setSubmitting(true);
    try {
      const registration = await registerForEvent({
        event,
        userId: user?.id ?? 'preview-current-user',
        attendeeName: parsed.data.attendeeName,
        trackInterest: parsed.data.trackInterest,
      });
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              confirmedCount:
                registration.confirmedCount ??
                (registration.status === 'confirmed'
                  ? prev.confirmedCount + 1
                  : prev.confirmedCount),
              waitlistCount:
                registration.waitlistCount ??
                (registration.status === 'waitlist'
                  ? (prev.waitlistCount ?? 0) + 1
                  : prev.waitlistCount),
              viewerRegistration: registration,
            }
          : prev,
      );
      setNotice(
        registration.status === 'waitlist'
          ? `Event is at capacity. Added to waitlist with pass ${registration.ticketCode}.`
          : `Seat confirmed! Ticket ${registration.ticketCode} is active.`,
      );
    } catch (err) {
      setFormError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!event || !event.viewerRegistration) return;
    const prevStatus = event.viewerRegistration.status;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const cancelRes = await cancelEventRegistration(
        event.id,
        user?.id ?? 'preview-current-user',
      );
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              confirmedCount:
                cancelRes.confirmedCount ??
                (prevStatus === 'confirmed'
                  ? Math.max(0, prev.confirmedCount - 1)
                  : prev.confirmedCount),
              waitlistCount:
                cancelRes.waitlistCount ??
                (prevStatus === 'waitlist'
                  ? Math.max(0, (prev.waitlistCount ?? 0) - 1)
                  : prev.waitlistCount),
              viewerRegistration: null,
            }
          : prev,
      );
      setNotice(
        prevStatus === 'waitlist'
          ? 'Your waitlist pass has been cancelled.'
          : 'Your registration has been cancelled and your seat was released.',
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FocusedShell backTo="/learning/events" backLabel="Events directory">
      <div className="max-w-5xl w-full mx-auto flex flex-col gap-gutter-lg">
        {error && <ErrorBanner title="Event load error" message={error} onRetry={loadEvent} />}
        {notice && <SuccessBanner title="Registration update" message={notice} />}

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : !event ? (
          <Card surface="low" className="text-center flex flex-col items-center gap-gutter-md py-12">
            <h2 className="font-headline text-headline-md">Event not found</h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This event may have concluded or been removed.
            </p>
            <Link to="/learning/events">
              <Button variant="primary">Return to Events</Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
            {/* Left 2 Columns: Event Showcase & Schedule */}
            <div className="lg:col-span-2 flex flex-col gap-gutter-lg">
              <Card surface="low" padding="none" className="overflow-hidden">
                <div className="aspect-video bg-light-surface-container dark:bg-dark-surface-container">
                  {event.bannerUrl ? (
                    <img
                      src={event.bannerUrl}
                      alt={event.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <MaterialIcon name="event" size="xl" />
                    </div>
                  )}
                </div>

                <div className="p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                      {event.category} · {event.locationLabel}
                    </span>
                  </div>

                  <h1 className="font-headline text-headline-md md:text-headline-lg text-light-on-surface dark:text-dark-on-surface break-words">
                    {event.title}
                  </h1>

                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                    {event.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <div className="flex items-center gap-gutter-xs min-w-0">
                      <Avatar
                        src={event.organizer.avatarUrl}
                        name={event.organizer.displayName}
                        size="sm"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface break-words">
                          Hosted by {event.organizer.displayName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatDetailedWindow(event.startsAt, event.endsAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              <Card surface="low" className="flex flex-col gap-gutter-md">
                <h2 className="font-title text-title-lg">Agenda &amp; Schedule</h2>
                {event.schedule.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Full session schedule will be posted by the host ahead of kickoff.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {event.schedule.map((slot, idx) => (
                      <div
                        key={`${slot.time}-${idx}`}
                        className="py-gutter-sm first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-xs"
                      >
                        <div className="flex flex-wrap items-baseline gap-x-gutter-md gap-y-1 min-w-0">
                          <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums shrink-0">
                            {slot.time}
                          </span>
                          <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                            {slot.title}
                          </span>
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {slot.speaker}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Right Column: Registration / Ticket Card */}
            <Card surface="base" className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-lg">Pass &amp; Capacity</h2>
                <Badge
                  variant={
                    event.confirmedCount >= event.capacity ? 'warning' : 'success'
                  }
                >
                  {Math.max(0, event.capacity - event.confirmedCount)} left
                </Badge>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>
                    {event.confirmedCount} registered
                    {(event.waitlistCount ?? 0) > 0
                      ? ` · ${event.waitlistCount} waitlisted`
                      : ''}
                  </span>
                  <span>{event.capacity} capacity</span>
                </div>
                <div className="h-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                  <div
                    className="h-full bg-light-primary dark:bg-dark-primary transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((event.confirmedCount / Math.max(1, event.capacity)) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              {event.viewerRegistration ? (
                <div className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="p-gutter-md rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-high shadow-xs flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-success dark:text-dark-success">
                      {event.viewerRegistration.status === 'waitlist'
                        ? 'WAITLIST PASS'
                        : 'CONFIRMED TICKET'}
                    </span>
                    <span className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {event.viewerRegistration.ticketCode}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      {event.viewerRegistration.attendeeName}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Track: {event.viewerRegistration.trackInterest}
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <Link to="/learning/live" className="w-full">
                      <Button variant="primary" className="w-full">
                        <MaterialIcon name="podcasts" size="sm" />
                        <span>View Live Stage Hub</span>
                      </Button>
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={submitting}
                      onClick={() => void handleCancel()}
                    >
                      Cancel registration
                    </Button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleRegister}
                  className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant"
                  noValidate
                >
                  {formError && <ErrorBanner title="Registration error" message={formError} />}

                  <Input
                    label="Attendee name"
                    value={attendeeName}
                    onChange={(e) => setAttendeeName(e.target.value)}
                    placeholder="Jordan Cole"
                    required
                  />

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Track interest
                    </span>
                    <select
                      value={trackInterest}
                      onChange={(e) => setTrackInterest(e.target.value)}
                      className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-xs font-body text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
                    >
                      {EVENT_TRACK_OPTIONS.map((track) => (
                        <option key={track} value={track}>
                          {track}
                        </option>
                      ))}
                    </select>
                  </label>

                  <Button type="submit" variant="primary" disabled={submitting}>
                    {submitting
                      ? 'Confirming pass...'
                      : event.confirmedCount >= event.capacity
                        ? 'Join waitlist'
                        : 'Confirm registration'}
                  </Button>
                </form>
              )}
            </Card>
          </div>
        )}
      </div>
    </FocusedShell>
  );
}
