import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  Modal,
  Tabs,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import { formatAuthError } from '../../../services/authService';
import {
  createEvent,
  createEventSchema,
  fetchEvents,
} from '../../../services/eventsService';
import type { EventItem } from '../../../types/domain';

type EventsTab = 'directory' | 'my-events' | 'calendar';

function formatEventWindow(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime())) return 'Date TBA';
  const datePart = start.toLocaleDateString(undefined, {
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
  return endTime ? `${datePart} · ${startTime}–${endTime}` : `${datePart} · ${startTime}`;
}

function toDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function EventsHubPage() {
  const { user, profile, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<EventsTab>('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [calendarMonth, setCalendarMonth] = useState(() => new Date(2026, 11, 1));
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>('2026-12-18');

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Showcase');
  const [locationLabel, setLocationLabel] = useState('Virtual Summit · Main Stage');
  const [startsAt, setStartsAt] = useState('2026-12-29T17:00');
  const [endsAt, setEndsAt] = useState('2026-12-29T19:00');
  const [capacity, setCapacity] = useState('150');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchEvents(user?.id ?? null);
      setEvents(res.events);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.locationLabel.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q)
      );
    });
  }, [events, searchQuery]);

  const myRegisteredEvents = useMemo(
    () => filteredEvents.filter((ev) => Boolean(ev.viewerRegistration)),
    [filteredEvents],
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, EventItem[]>();
    for (const ev of events) {
      const d = new Date(ev.startsAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = toDayKey(d);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; key: string | null }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ day: null, key: null });
    }
    for (let d = 1; d <= totalDays; d += 1) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, key });
    }
    return cells;
  }, [calendarMonth]);

  const selectedDayEvents = useMemo(() => {
    if (!selectedDayKey) return [];
    return eventsByDay.get(selectedDayKey) ?? [];
  }, [eventsByDay, selectedDayKey]);

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isConfigured && !user) {
      navigate('/auth/signin?next=/events');
      return;
    }

    const parsed = createEventSchema.safeParse({
      title,
      description,
      category,
      startsAt,
      endsAt,
      locationLabel,
      capacity,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check your event details.');
      return;
    }

    if (new Date(parsed.data.endsAt).getTime() <= new Date(parsed.data.startsAt).getTime()) {
      setFormError('End time must be after the start time.');
      return;
    }

    const organizerSummary = {
      id: user?.id ?? 'preview-current-user',
      displayName: profile?.displayName || profile?.username || 'Jordan Cole',
      username: profile?.username || 'jordan_builds',
      avatarUrl: profile?.avatarUrl ?? null,
      primaryRole: profile?.primaryRole ?? 'mentor',
    };

    if (!isConfigured || !user) {
      const localEvent: EventItem = {
        id: `preview-event-${Date.now()}`,
        organizerId: organizerSummary.id,
        organizer: organizerSummary,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        startsAt: new Date(parsed.data.startsAt).toISOString(),
        endsAt: new Date(parsed.data.endsAt).toISOString(),
        locationLabel: parsed.data.locationLabel,
        capacity: parsed.data.capacity,
        confirmedCount: 1,
        bannerUrl: '/src/assets/images/nigerian_showcase_stage_1797094463353.jpg',
        schedule: [],
        viewerRegistration: null,
        createdAt: new Date().toISOString(),
      };
      setEvents((prev) => [...prev, localEvent]);
      setModalOpen(false);
      setTitle('');
      setDescription('');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createEvent({
        organizerId: user.id,
        organizerSummary,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        startsAt: parsed.data.startsAt,
        endsAt: parsed.data.endsAt,
        locationLabel: parsed.data.locationLabel,
        capacity: parsed.data.capacity,
      });
      setEvents((prev) => [...prev, created]);
      setModalOpen(false);
      setTitle('');
      setDescription('');
    } catch (err) {
      setFormError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const renderEventList = (items: EventItem[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
      {items.map((ev) => {
        const seatsLeft = Math.max(0, ev.capacity - ev.confirmedCount);
        return (
          <Card
            key={ev.id}
            surface="low"
            padding="none"
            className="overflow-hidden flex flex-col"
          >
            <div className="relative aspect-video bg-light-surface-container dark:bg-dark-surface-container">
              {ev.bannerUrl ? (
                <img
                  src={ev.bannerUrl}
                  alt={ev.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <MaterialIcon name="event" size="xl" />
                </div>
              )}
            </div>

            <div className="p-gutter-md sm:p-gutter-lg flex-1 flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center justify-between gap-gutter-xs sm:gap-gutter-sm">
                  <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                    {ev.category} · {ev.locationLabel}
                  </span>
                  {ev.viewerRegistration && (
                    <Badge variant="success">
                      {ev.viewerRegistration.ticketCode}
                    </Badge>
                  )}
                </div>

                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  {ev.title}
                </h3>

                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                  {ev.description}
                </p>

                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums pt-1">
                  {formatEventWindow(ev.startsAt, ev.endsAt)} ·{' '}
                  {seatsLeft > 0
                    ? `${seatsLeft} seats open`
                    : (ev.waitlistCount ?? 0) > 0
                      ? `Waitlist open (${ev.waitlistCount} waiting)`
                      : 'Waitlist open'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <Avatar
                    src={ev.organizer.avatarUrl}
                    name={ev.organizer.displayName}
                    size="sm"
                  />
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {ev.organizer.displayName}
                  </span>
                </div>

                <Link to={`/learning/events/${ev.id}`} className="shrink-0">
                  <Button
                    variant={ev.viewerRegistration ? 'secondary' : 'primary'}
                    size="sm"
                  >
                    {ev.viewerRegistration ? 'View ticket' : 'Register'}
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );

  return (
    <AppShell
      title="Events"
      primaryAction={
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
        >
          <MaterialIcon name="event_available" size="md" />
          <span className="hidden sm:inline">Host event</span>
          <span className="sm:hidden">Host</span>
        </Button>
      }
      rightRail={
        <div className="flex flex-col gap-gutter-md">
          <Card surface="low" className="flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md">Your passes</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {myRegisteredEvents.length} active registration
              {myRegisteredEvents.length === 1 ? '' : 's'}
            </p>
            {myRegisteredEvents.slice(0, 3).map((ev) => (
              <Link
                key={ev.id}
                to={`/learning/events/${ev.id}`}
                className="flex items-center justify-between gap-gutter-xs py-1.5 border-t border-light-outline-variant dark:border-dark-outline-variant hover:underline"
              >
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                  {ev.title}
                </span>
                <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary shrink-0 tabular-nums">
                  {ev.viewerRegistration?.ticketCode}
                </span>
              </Link>
            ))}
          </Card>
        </div>
      }
    >
      <div className="max-w-5xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Community Events &amp; Showcases
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Reserve seats for STEM showcases, hardware sprints, and mentored workshops.
            </p>
          </div>

          <div className="w-full md:w-72">
            <Input
              aria-label="Search events"
              placeholder="Search title, track, location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <Tabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as EventsTab)}
          items={[
            {
              id: 'directory',
              label: 'Event directory',
              icon: 'event',
              count: filteredEvents.length,
            },
            {
              id: 'my-events',
              label: 'My events',
              icon: 'confirmation_number',
              count: myRegisteredEvents.length,
            },
            {
              id: 'calendar',
              label: 'Calendar',
              icon: 'calendar_month',
            },
          ]}
        />

        {error && <ErrorBanner title="Events error" message={error} onRetry={loadEvents} />}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : activeTab === 'directory' ? (
          filteredEvents.length === 0 ? (
            <EmptyState
              icon="event_busy"
              title="No matching events"
              description="Adjust your search filter or host a new community showcase."
              action={
                <Button variant="secondary" onClick={() => setSearchQuery('')}>
                  Clear filter
                </Button>
              }
            />
          ) : (
            renderEventList(filteredEvents)
          )
        ) : activeTab === 'my-events' ? (
          myRegisteredEvents.length === 0 ? (
            <EmptyState
              icon="confirmation_number"
              title="No registered events yet"
              description="Browse the directory and claim a pass to any showcase or sprint."
              action={
                <Button variant="primary" onClick={() => setActiveTab('directory')}>
                  Browse event directory
                </Button>
              }
            />
          ) : (
            renderEventList(myRegisteredEvents)
          )
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
            <Card surface="low" className="lg:col-span-2 flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md">
                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  {calendarMonth.toLocaleDateString(undefined, {
                    month: 'long',
                    year: 'numeric',
                  })}
                </h3>
                <div className="flex items-center gap-gutter-xs">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label="Previous month"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
                      )
                    }
                  >
                    <MaterialIcon name="chevron_left" size="sm" />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label="Next month"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
                      )
                    }
                  >
                    <MaterialIcon name="chevron_right" size="sm" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {[
                  { full: 'Sun', short: 'S' },
                  { full: 'Mon', short: 'M' },
                  { full: 'Tue', short: 'T' },
                  { full: 'Wed', short: 'W' },
                  { full: 'Thu', short: 'T' },
                  { full: 'Fri', short: 'F' },
                  { full: 'Sat', short: 'S' },
                ].map((d) => (
                  <div key={d.full} className="py-1">
                    <span className="hidden sm:inline">{d.full}</span>
                    <span className="sm:hidden">{d.short}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, index) => {
                  if (!cell.day || !cell.key) {
                    return <div key={`empty-${index}`} className="min-h-[48px] sm:h-20 rounded bg-transparent" />;
                  }
                  const dayEvents = eventsByDay.get(cell.key) ?? [];
                  const isSelected = selectedDayKey === cell.key;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelectedDayKey(cell.key)}
                      className={`min-h-[48px] sm:h-20 p-1 sm:p-1.5 rounded-lg border text-left flex flex-col items-center sm:items-stretch justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-light-primary dark:border-dark-primary bg-light-primary-container/55 dark:bg-dark-secondary-container/70'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/70 dark:bg-dark-surface-container hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                      }`}
                    >
                      <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {cell.day}
                      </span>
                      {dayEvents.length > 0 && (
                        <>
                          <span
                            className="sm:hidden inline-flex items-center gap-0.5 font-mono text-[10px] text-light-primary dark:text-dark-primary tabular-nums"
                            aria-label={`${dayEvents.length} events`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-light-primary dark:bg-dark-primary" />
                            {dayEvents.length > 1 ? dayEvents.length : ''}
                          </span>
                          <span className="hidden sm:inline font-label text-label-sm text-light-primary dark:text-dark-primary truncate">
                            {dayEvents.length} event{dayEvents.length > 1 ? 's' : ''}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </Card>

            <Card surface="low" className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-0.5">
                <h3 className="font-title text-title-md">Day schedule</h3>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {selectedDayKey || 'Select a date'}
                </span>
              </div>

              {selectedDayEvents.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No events scheduled on this date. Select a highlighted day to inspect details.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                    >
                      <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                        {ev.category} · {ev.locationLabel}
                      </span>
                      <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        {ev.title}
                      </span>
                      <Link
                        to={`/learning/events/${ev.id}`}
                        className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline pt-1"
                      >
                        Open details &amp; RSVP
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>

      {/* Host Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Host a community event"
      >
        <form onSubmit={handleCreateEvent} className="flex flex-col gap-gutter-md" noValidate>
          {formError && <ErrorBanner title="Check event fields" message={formError} />}

          <Input
            label="Event title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Spring Hardware Build Day"
            required
          />

          <Textarea
            label="Overview"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Share what builders will learn, present, or collaborate on."
            rows={3}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <Input
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Showcase"
              required
            />
            <Input
              label="Capacity"
              type="number"
              min={5}
              max={5000}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              required
            />
          </div>

          <Input
            label="Location or virtual room"
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <Input
              label="Starts at"
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              required
            />
            <Input
              label="Ends at"
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Publishing...' : 'Publish event'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
