import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { protocolsApi } from '../services/platformApi';
import { useToast } from '../context/hooks';
import SearchInput from '../components/ui/SearchInput';
import FilterBar from '../components/ui/FilterBar';
import ProtocolCard from '../components/ui/ProtocolCard';
import Pagination from '../components/ui/Pagination';
import { CardSkeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';

const OSI_LAYERS = ['Application', 'Presentation', 'Transport', 'Network', 'Data Link', 'Physical'];
const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];

export default function ProtocolsPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [protocols, setProtocols] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [bookmarkBusy, setBookmarkBusy] = useState(null);

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [category, setCategory] = useState(() => searchParams.get('category') || '');
  const [osiLayer, setOsiLayer] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    protocolsApi
      .categories()
      .then((res) => setCategories(res.data?.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return protocolsApi.list({ search, category, osi_layer: osiLayer, difficulty, page, limit: 9 });
      })
      .then((res) => {
        if (!active) return;
        setProtocols(res.data?.items || []);
        setPagination(res.data?.pagination || { page: 1, total_pages: 1, total: 0 });
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Unable to load protocols.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, category, osiLayer, difficulty, page, toast]);

  const handleToggleBookmark = async (id) => {
    setBookmarkBusy(id);
    try {
      const res = await protocolsApi.toggleBookmark(id);
      const bookmarked = Boolean(res.data?.bookmarked);
      setProtocols((prev) => prev.map((p) => (p.id === id ? { ...p, is_bookmarked: bookmarked } : p)));
      toast.success(bookmarked ? 'Added to bookmarks.' : 'Removed from bookmarks.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBookmarkBusy(null);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('');
    setOsiLayer('');
    setDifficulty('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || category || osiLayer || difficulty);

  return (
    <div className="space-y-6">
      <SeoHead canonicalPath="/protocols" />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Protocols', to: '/protocols' }]} />
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Network Protocol Explorer
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Inspect OSI/TCP-IP layers, ports, RFC specifications, handshakes, and security postures.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search protocols by name, acronym, RFC, or summary..."
            className="flex-1"
          />
          <FilterBar
            hasActiveFilters={hasActiveFilters}
            onReset={resetFilters}
            filters={[
              {
                key: 'category',
                label: 'Categories',
                value: category,
                onChange: (val) => {
                  setCategory(val);
                  setPage(1);
                },
                options: categories.map((c) => ({ value: c.slug, label: c.name })),
              },
              {
                key: 'osi_layer',
                label: 'OSI Layers',
                value: osiLayer,
                onChange: (val) => {
                  setOsiLayer(val);
                  setPage(1);
                },
                options: OSI_LAYERS.map((l) => ({ value: l, label: l })),
              },
              {
                key: 'difficulty',
                label: 'Difficulties',
                value: difficulty,
                onChange: (val) => {
                  setDifficulty(val);
                  setPage(1);
                },
                options: DIFFICULTIES.map((d) => ({ value: d, label: d })),
              },
            ]}
          />
        </div>
      </div>

      {loading ? (
        <CardSkeleton count={6} />
      ) : protocols.length === 0 ? (
        <EmptyState
          title="No matching protocols"
          description="Try broadening your search keywords or clearing your active layer filters."
          action={
            hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500"
              >
                Clear Filters
              </button>
            )
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {protocols.map((protocol) => (
              <ProtocolCard
                key={protocol.id}
                protocol={protocol}
                onToggleBookmark={handleToggleBookmark}
                bookmarkPending={bookmarkBusy === protocol.id}
              />
            ))}
          </div>
          <Pagination
            page={pagination.page}
            totalPages={pagination.total_pages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
