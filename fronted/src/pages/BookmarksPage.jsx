import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Trash2 } from 'lucide-react';
import { protocolsApi } from '../services/platformApi';
import { useToast } from '../context/hooks';
import Badge from '../components/ui/Badge';
import { CardSkeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';

export default function BookmarksPage() {
  const toast = useToast();
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    protocolsApi
      .bookmarks()
      .then((res) => {
        if (active) setBookmarks(res.data?.items || []);
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Failed to load bookmarks.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleRemove = async (id) => {
    try {
      await protocolsApi.toggleBookmark(id);
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
      toast.info('Bookmark removed.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Saved Bookmarks
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Quick-access protocols and study notes saved to your account.
        </p>
      </div>

      {loading ? (
        <CardSkeleton count={3} />
      ) : bookmarks.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No bookmarks yet"
          description="Bookmark any protocol in the explorer to keep it handy for review."
          action={
            <Link
              to="/protocols"
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500"
            >
              Browse Protocols
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {bookmarks.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="sky">{item.osi_layer}</Badge>
                    <Badge tone="neutral">{item.category_name}</Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    aria-label="Remove bookmark"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <Link
                  to={`/protocols/${item.slug}`}
                  className="mt-3 block text-lg font-semibold text-slate-900 hover:text-sky-600 dark:text-slate-100 dark:hover:text-sky-400"
                >
                  {item.name}
                </Link>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{item.summary}</p>
                {item.personal_note && (
                  <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                    Note: {item.personal_note}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
