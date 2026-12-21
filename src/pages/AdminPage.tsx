import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { Download, Image as ImageIcon, LogOut, RotateCcw, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { VehicleImage } from '../components/VehicleImage.tsx';
import { Button, Input } from '../components/ui/primitives.tsx';
import { SEED_CARS } from '../data/cars.ts';
import {
  auth,
  db,
  deleteCarImageOverride,
  handleFirestoreError,
  isValidCarImageUrl,
  OperationType,
  OWNER_EMAIL,
  saveCarImageOverride,
  signInWithGoogle,
  signOutUser,
  updateBookingStatus,
  updateLeadStatus,
  type StoredBooking,
  type StoredLead,
} from '../lib/firebase.ts';
import { usePageMeta } from '../lib/router.tsx';
import { useVehicleMedia } from '../lib/vehicle-media.tsx';

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const escape = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\r\n',
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AdminPage() {
  usePageMeta(
    'Owner Inbox – AutoVista Motors',
    'View and manage real customer leads and test drive bookings saved in AutoVista Motors.',
  );

  const { overrides, getPrimaryImage, getImageSourceLabel, setLocalOverride, removeLocalOverride } =
    useVehicleMedia();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<'leads' | 'bookings' | 'photos'>('leads');
  const [leads, setLeads] = useState<StoredLead[]>([]);
  const [bookings, setBookings] = useState<StoredBooking[]>([]);
  const [signingIn, setSigningIn] = useState(false);
  const [photoDrafts, setPhotoDrafts] = useState<Record<string, string>>({});
  const [savingCarId, setSavingCarId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isOwner =
    Boolean(user) &&
    user?.emailVerified === true &&
    user?.email?.toLowerCase() === OWNER_EMAIL.toLowerCase();

  useEffect(() => {
    if (!authReady || !isOwner) {
      setLeads([]);
      setBookings([]);
      return;
    }

    const leadsQuery = query(collection(db, 'leads'), limit(100));
    const unsubLeads = onSnapshot(
      leadsQuery,
      (snap) => {
        const next: StoredLead[] = [];
        snap.forEach((d) => next.push(d.data() as StoredLead));
        next.sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
        setLeads(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'leads'),
    );

    const bookingsQuery = query(collection(db, 'bookings'), limit(100));
    const unsubBookings = onSnapshot(
      bookingsQuery,
      (snap) => {
        const next: StoredBooking[] = [];
        snap.forEach((d) => next.push(d.data() as StoredBooking));
        next.sort((a, b) => (b.date + b.slot).localeCompare(a.date + a.slot));
        setBookings(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bookings'),
    );

    return () => {
      unsubLeads();
      unsubBookings();
    };
  }, [authReady, isOwner]);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch {
      toast.error('Google sign-in was cancelled or blocked.');
    } finally {
      setSigningIn(false);
    }
  };

  if (!authReady) {
    return (
      <div className="pt-36 pb-24 text-center text-sm text-zinc-400">
        Checking showroom session…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="pt-36 pb-24 mx-auto max-w-md px-4">
        <div className="glass-panel rounded-2xl p-8 text-center space-y-5">
          <div className="mx-auto h-12 w-12 rounded-xl bg-[#E11D2E]/15 border border-[#E11D2E]/35 flex items-center justify-center">
            <Shield className="h-5 w-5 text-[#E11D2E]" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Owner Inbox</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Sign in with the authorized showroom Google account to view real customer leads and
              test drive bookings.
            </p>
          </div>
          <Button onClick={handleLogin} disabled={signingIn} className="w-full">
            {signingIn ? 'Signing in…' : 'Sign in with Google'}
          </Button>
        </div>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="pt-36 pb-24 mx-auto max-w-md px-4">
        <div className="glass-panel rounded-2xl p-8 text-center space-y-5">
          <h1 className="font-display text-2xl font-bold text-white">Access Restricted</h1>
          <p className="text-sm text-zinc-400">
            Signed in as <span className="text-white">{user.email}</span>. Customer inquiries and
            bookings are restricted to the verified showroom owner.
          </p>
          <Button variant="outline" onClick={() => signOutUser()} className="w-full">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </div>
    );
  }

  const exportLeadsCsv = () => {
    downloadCsv(
      'autovista-leads.csv',
      ['Date', 'Name', 'Phone', 'Email', 'InterestedCar', 'Budget', 'Notes', 'Status'],
      leads.map((l) => [l.date, l.name, l.phone, l.email, l.interestedCar, l.budget, l.notes, l.status]),
    );
  };

  const exportBookingsCsv = () => {
    downloadCsv(
      'autovista-bookings.csv',
      ['Id', 'CarId', 'Vehicle', 'Date', 'Slot', 'Name', 'Phone', 'Email', 'Notes', 'Status'],
      bookings.map((b) => [b.id, b.carId, b.carLabel, b.date, b.slot, b.name, b.phone, b.email, b.notes, b.status]),
    );
  };

  return (
    <div className="pt-28 pb-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#E11D2E]">Live Cloud Database</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-white">
            Owner Inbox
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Signed in as {user.email} · Real-time submissions stored in Firestore
          </p>
        </div>
        <div className="flex items-center gap-3">
          {tab !== 'photos' && (
            <Button
              variant="outline"
              size="sm"
              onClick={tab === 'leads' ? exportLeadsCsv : exportBookingsCsv}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => signOutUser()}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
        <button
          type="button"
          onClick={() => setTab('leads')}
          className={`h-10 px-4 rounded-lg text-sm font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'leads' ? 'bg-[#E11D2E] text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Leads ({leads.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('bookings')}
          className={`h-10 px-4 rounded-lg text-sm font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'bookings' ? 'bg-[#E11D2E] text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Bookings ({bookings.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('photos')}
          className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'photos' ? 'bg-[#E11D2E] text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
          Vehicle Photos ({SEED_CARS.length})
        </button>
      </div>

      {/* Leads Table */}
      {tab === 'leads' && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {leads.length === 0 ? (
            <p className="p-12 text-center text-sm text-zinc-400">
              No inquiries submitted yet. Any message sent via the Contact page will appear here
              instantly.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-zinc-400">
                    <th className="p-4 font-medium">Date</th>
                    <th className="p-4 font-medium">Name</th>
                    <th className="p-4 font-medium">Phone</th>
                    <th className="p-4 font-medium">Email</th>
                    <th className="p-4 font-medium">Interested Car</th>
                    <th className="p-4 font-medium">Budget</th>
                    <th className="p-4 font-medium">Notes</th>
                    <th className="p-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-white/[0.02] align-top">
                      <td className="p-4 tabular-nums text-zinc-400 whitespace-nowrap">
                        {lead.date}
                      </td>
                      <td className="p-4 font-medium text-white whitespace-nowrap">{lead.name}</td>
                      <td className="p-4 tabular-nums text-zinc-300 whitespace-nowrap">
                        {lead.phone || '—'}
                      </td>
                      <td className="p-4 text-zinc-300">{lead.email}</td>
                      <td className="p-4 text-zinc-300">{lead.interestedCar || '—'}</td>
                      <td className="p-4 tabular-nums text-zinc-300 whitespace-nowrap">
                        {lead.budget || '—'}
                      </td>
                      <td className="p-4 text-zinc-400 max-w-xs">{lead.notes}</td>
                      <td className="p-4">
                        <select
                          aria-label={`Status for ${lead.name}`}
                          value={lead.status}
                          onChange={async (e) => {
                            try {
                              await updateLeadStatus(
                                lead.id,
                                e.target.value as StoredLead['status'],
                              );
                              toast.success('Lead status updated');
                            } catch {
                              toast.error('Could not update status');
                            }
                          }}
                          className="h-8 rounded-md bg-[#0E0E14] border border-white/15 px-2 text-xs text-white cursor-pointer"
                        >
                          <option value="New">New</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Bookings Table */}
      {tab === 'bookings' && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {bookings.length === 0 ? (
            <p className="p-12 text-center text-sm text-zinc-400">
              No test drive bookings yet. Reservations submitted via Book a Test Drive will appear
              here in real time.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-zinc-400">
                    <th className="p-4 font-medium">Date</th>
                    <th className="p-4 font-medium">Slot</th>
                    <th className="p-4 font-medium">Car ID</th>
                    <th className="p-4 font-medium">Vehicle</th>
                    <th className="p-4 font-medium">Name</th>
                    <th className="p-4 font-medium">Phone</th>
                    <th className="p-4 font-medium">Email</th>
                    <th className="p-4 font-medium">Notes</th>
                    <th className="p-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-white/[0.02] align-top">
                      <td className="p-4 tabular-nums text-zinc-300 whitespace-nowrap">{b.date}</td>
                      <td className="p-4 tabular-nums text-white font-medium whitespace-nowrap">
                        {b.slot}
                      </td>
                      <td className="p-4 tabular-nums text-zinc-400 whitespace-nowrap">
                        {b.carId}
                      </td>
                      <td className="p-4 text-zinc-300">{b.carLabel}</td>
                      <td className="p-4 font-medium text-white whitespace-nowrap">{b.name}</td>
                      <td className="p-4 tabular-nums text-zinc-300 whitespace-nowrap">
                        {b.phone}
                      </td>
                      <td className="p-4 text-zinc-300">{b.email}</td>
                      <td className="p-4 text-zinc-400 max-w-xs">{b.notes || '—'}</td>
                      <td className="p-4">
                        <select
                          aria-label={`Status for ${b.id}`}
                          value={b.status}
                          onChange={async (e) => {
                            try {
                              await updateBookingStatus(
                                b.id,
                                e.target.value as StoredBooking['status'],
                              );
                              toast.success('Booking status updated');
                            } catch {
                              toast.error('Could not update status');
                            }
                          }}
                          className="h-8 rounded-md bg-[#0E0E14] border border-white/15 px-2 text-xs text-white cursor-pointer"
                        >
                          <option value="Confirmed">Confirmed</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {/* Vehicle Photos Manager */}
      {tab === 'photos' && (
        <div className="space-y-5">
          <p className="text-sm text-zinc-400 max-w-3xl">
            Paste a direct <span className="text-zinc-200">https://</span> image URL for any
            vehicle to update its photo across Home, Inventory, Car Details, Compare, and Test
            Drive instantly. If a link fails to load, the showroom safely falls back to that car’s
            color-matched silhouette.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {SEED_CARS.map((car) => {
              const savedCustom = overrides[car.id] ?? '';
              const draftValue = photoDrafts[car.id] ?? savedCustom;
              const trimmedDraft = draftValue.trim();
              const isValidDraft = trimmedDraft.length > 0 && isValidCarImageUrl(trimmedDraft);
              const previewSrc = isValidDraft ? trimmedDraft : getPrimaryImage(car);
              const sourceLabel = getImageSourceLabel(car);
              const isBusy = savingCarId === car.id;
              const hasDirtyUrl = trimmedDraft !== savedCustom;

              return (
                <article
                  key={car.id}
                  className="glass-panel rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] w-full bg-[#0E0E14] overflow-hidden">
                    <VehicleImage
                      src={previewSrc}
                      car={car}
                      alt={`${car.year} ${car.make} ${car.model}`}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="p-4 flex-1 flex flex-col gap-3">
                    <div>
                      <p className="text-xs text-zinc-400 tabular-nums">
                        {car.id} · {car.year} · {sourceLabel}
                      </p>
                      <h2 className="mt-0.5 font-display text-base font-semibold text-white">
                        {car.make} {car.model}
                      </h2>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-zinc-400">
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/30 shrink-0"
                          style={{ backgroundColor: car.paintHex || '#71717A' }}
                          aria-hidden="true"
                        />
                        <span>{car.color}</span>
                      </p>
                    </div>

                    <div className="mt-auto space-y-2.5">
                      <Input
                        type="url"
                        aria-label={`Image URL for ${car.make} ${car.model}`}
                        placeholder="https://example.com/photo.jpg"
                        value={draftValue}
                        onChange={(e) =>
                          setPhotoDrafts((prev) => ({ ...prev, [car.id]: e.target.value }))
                        }
                        className="h-10 text-xs"
                      />
                      {trimmedDraft.length > 0 && !isValidDraft && (
                        <p className="text-xs text-red-400">
                          Enter a valid https:// URL without spaces.
                        </p>
                      )}
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          disabled={isBusy || !isValidDraft || !hasDirtyUrl}
                          onClick={async () => {
                            setSavingCarId(car.id);
                            try {
                              const saved = await saveCarImageOverride(car.id, trimmedDraft);
                              setLocalOverride(car.id, saved);
                              setPhotoDrafts((prev) => ({ ...prev, [car.id]: saved }));
                              toast.success(`${car.make} ${car.model} photo updated`);
                            } catch (err) {
                              toast.error(
                                err instanceof Error ? err.message : 'Could not save photo URL',
                              );
                            } finally {
                              setSavingCarId(null);
                            }
                          }}
                          className="flex-1 h-9 text-xs"
                        >
                          {isBusy ? 'Saving…' : 'Save Photo'}
                        </Button>
                        {savedCustom && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            aria-label={`Reset photo for ${car.make} ${car.model}`}
                            onClick={async () => {
                              setSavingCarId(car.id);
                              try {
                                await deleteCarImageOverride(car.id);
                                removeLocalOverride(car.id);
                                setPhotoDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[car.id];
                                  return next;
                                });
                                toast.success(`${car.make} ${car.model} reset to default`);
                              } catch {
                                toast.error('Could not reset photo');
                              } finally {
                                setSavingCarId(null);
                              }
                            }}
                            className="h-9 px-3 text-xs"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Reset
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
