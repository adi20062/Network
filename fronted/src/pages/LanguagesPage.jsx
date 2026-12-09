import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { platformApi } from '../services/platformApi';
import { useToast } from '../context/hooks';
import SearchInput from '../components/ui/SearchInput';
import FilterBar from '../components/ui/FilterBar';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import CodeBlock from '../components/ui/CodeBlock';
import { CardSkeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';
import { buildCourseSchema } from '../config/seoCatalog';

const SYNTAX_TABS = [
  { key: 'data_types', label: 'Data Types' },
  { key: 'variables', label: 'Variables' },
  { key: 'conditions', label: 'Conditions' },
  { key: 'loops', label: 'Loops' },
  { key: 'functions', label: 'Functions' },
  { key: 'oop', label: 'OOP / Structs' },
];

export default function LanguagesPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('');

  const [selectedLang, setSelectedLang] = useState(null);
  const [syntaxTab, setSyntaxTab] = useState('functions');

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return platformApi.languages({ search, category, difficulty, limit: 50 });
      })
      .then((res) => {
        if (!active) return;
        setItems(res.data?.items || []);
        if (res.data?.categories) setCategories(res.data.categories);
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Unable to load programming languages.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, category, difficulty, toast]);

  const openDetail = (lang) => {
    setSelectedLang(lang);
    setSyntaxTab('functions');
  };

  return (
    <div className="space-y-6">
      <SeoHead
        canonicalPath="/languages"
        schemas={[
          buildCourseSchema({
            name: 'Programming Languages for Networking & Backend',
            description:
              'Compare 30 programming languages by syntax, OOP models, socket libraries, and backend networking frameworks.',
            canonicalPath: '/languages',
          }),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Languages', to: '/languages' }]} />
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Programming Language Explorer (30 Languages)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Compare syntax, OOP models, networking libraries, frameworks, and APIs across 30 languages.
          </p>
        </div>
        <Badge tone="sky">{items.length} Languages Loaded</Badge>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search languages, libraries, or networking strengths..."
          className="flex-1"
        />
        <FilterBar
          hasActiveFilters={Boolean(search || category || difficulty)}
          onReset={() => {
            setSearch('');
            setCategory('');
            setDifficulty('');
          }}
          filters={[
            {
              key: 'category',
              label: 'Categories',
              value: category,
              onChange: setCategory,
              options: categories.map((c) => ({ value: c, label: c })),
            },
            {
              key: 'difficulty',
              label: 'Difficulty',
              value: difficulty,
              onChange: setDifficulty,
              options: ['Beginner', 'Intermediate', 'Advanced'].map((d) => ({ value: d, label: d })),
            },
          ]}
        />
      </div>

      {loading ? (
        <CardSkeleton count={6} />
      ) : items.length === 0 ? (
        <EmptyState title="No languages matched your filters" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((lang) => (
            <article
              key={lang.id}
              onClick={() => openDetail(lang)}
              className="flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-sky-500/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-600/15 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                      {lang.icon_code || lang.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{lang.name}</h2>
                      <p className="text-[11px] text-slate-500">{lang.category}</p>
                    </div>
                  </div>
                  <Badge tone={lang.difficulty === 'Beginner' ? 'emerald' : lang.difficulty === 'Intermediate' ? 'amber' : 'rose'}>
                    {lang.difficulty}
                  </Badge>
                </div>

                <p className="mt-3 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{lang.description}</p>
                <p className="mt-2 line-clamp-2 text-xs text-slate-500">
                  <strong className="text-slate-700 dark:text-slate-300">Networking: </strong>
                  {lang.networking_strength}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <span className="truncate text-slate-400">{lang.paradigm}</span>
                <span className="font-semibold text-sky-600 dark:text-sky-400">Explore &rarr;</span>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedLang)}
        onClose={() => setSelectedLang(null)}
        title={selectedLang?.name || ''}
        subtitle={selectedLang ? `${selectedLang.category} • ${selectedLang.paradigm}` : ''}
        maxWidth="max-w-3xl"
      >
        {selectedLang && (
          <div className="space-y-4 text-sm">
            <p className="text-slate-700 dark:text-slate-300">{selectedLang.description}</p>
            {selectedLang.history && (
              <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-950">
                <strong>History: </strong>
                {selectedLang.history}
              </div>
            )}

            {selectedLang.features?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedLang.features.map((f, idx) => (
                  <Badge key={idx} tone="sky">{f}</Badge>
                ))}
              </div>
            )}

            {/* Syntax Examples Tabs */}
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {SYNTAX_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSyntaxTab(t.key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                      syntaxTab === t.key
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <CodeBlock
                title={SYNTAX_TABS.find((t) => t.key === syntaxTab)?.label}
                language={selectedLang.slug}
                code={selectedLang.syntax_examples?.[syntaxTab] || selectedLang.sample_code || ''}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                <p className="font-bold text-emerald-600 dark:text-emerald-400">Advantages</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{selectedLang.advantages}</p>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                <p className="font-bold text-amber-600 dark:text-amber-400">Disadvantages</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{selectedLang.disadvantages}</p>
              </div>
            </div>

            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <p><strong>Popular Frameworks:</strong> {selectedLang.popular_frameworks}</p>
              <p><strong>Related APIs:</strong> {selectedLang.related_apis}</p>
              <p className="sm:col-span-2"><strong>Use Cases:</strong> {selectedLang.use_cases}</p>
            </div>

            {selectedLang.learning_resources?.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                {selectedLang.learning_resources.map((r, i) => (
                  <a
                    key={i}
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
                  >
                    {r.title}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
