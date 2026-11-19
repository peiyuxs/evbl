'use client';
import { useState } from 'react';
import NavBar from '../../components/navbar';

// Mock Data
const mockKeywords = ['New Jersey', 'Bergen County'];
const mockResults = [
  {
    id: 1,
    title: 'Battery collection and recycling',
    status: 'Proposed',
    description: 'Collection and responsible handling of retired EV batteries.',
    topic: 'Recycling',
    source: 'Source: pending verification',
    updated: 'Updated: pending - illustrate sample',
    bookmarked: false,
  },
  {
    id: 2,
    title: 'Second-life battery applications',
    status: 'In review',
    description: 'Assessing retired batteries for stationary energy storage.',
    topic: 'Second life',
    source: 'Source: pending verification',
    updated: 'Updated: pending - illustrate sample',
    bookmarked: false,
  },
  {
    id: 3,
    title: 'Battery storage and safety',
    status: 'Enacted',
    description: 'Safe storage, transportation, and end-of-life handling.',
    topic: 'Safety',
    source: 'Source: pending verification',
    updated: 'Updated: pending - illustrate sample',
    bookmarked: false,
  },
  {
    id: 4,
    title: 'Policy details pending',
    status: 'Pending',
    description: 'Add a verified policy record here.',
    topic: 'Not assigned',
    source: 'Source: pending verification',
    updated: 'Updated: pending; record not provided',
    bookmarked: false,
  },
  {
    id: 5,
    title: 'Policy details pending',
    status: 'Pending',
    description: 'Add a verified policy record here.',
    topic: 'Not assigned',
    source: 'Source: pending verification',
    updated: 'Updated: pending; record not provided',
    bookmarked: false,
  },
  {
    id: 6,
    title: 'Policy details pending',
    status: 'Pending',
    description: 'Add a verified policy record here.',
    topic: 'Not assigned',
    source: 'Source: pending verification',
    updated: 'Updated: pending; record not provided',
    bookmarked: false,
  },
];

const mockSummaries = [
  {
    id: 1,
    title: 'Battery collection and recycling',
    summary: 'Collection and responsible handling of retired EV batteries.',
  },
  {
    id: 2,
    title: 'Second-life battery applications',
    summary: 'Assessing retired batteries for stationary energy storage.',
  },
  {
    id: 3,
    title: 'Battery storage and safety',
    summary: 'Safe storage, transportation, and end-of-life handling.',
  },
];

const statusBadgeStyles: Record<string, string> = {
  'Proposed': 'bg-[#02542d]/10 border-[#02542d] text-[#02542d]',
  'In review': 'bg-[#238b45]/10 border-[#238b45] text-[#238b45]',
  'Enacted': 'bg-[#00bf63]/10 border-[#00bf63] text-[#00bf63]',
  'Pending': 'bg-[#e7f2ea]/60 border-[#e7f2ea] text-gray-600',
};

export default function SearchPage() {
  // State hooks
  const [keywords, setKeywords] = useState([...mockKeywords]);
  const [jurisdiction, setJurisdiction] = useState('States');
  const [policyTopic, setPolicyTopic] = useState('Value');
  const [status, setStatus] = useState('All');
  const [sort, setSort] = useState('New');
  const [bookmark, setBookmark] = useState<number[]>([]);
  const [activePage, setActivePage] = useState(1);
  const [aiSummaries, setAiSummaries] = useState([...mockSummaries]);
  const [results, setResults] = useState(mockResults);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalResult, setModalResult] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Filtering/search logic (mock, eventually replace with real backend call)
  let filteredResults = mockResults.filter((item) => {
    if (searchQuery && !(item.title.toLowerCase().includes(searchQuery.toLowerCase()) || item.description.toLowerCase().includes(searchQuery.toLowerCase()))) {
      return false;
    }
    if (status !== 'All' && item.status !== status) return false;
    if (policyTopic !== 'Value' && item.topic !== policyTopic) return false;
    if (keywords.length && !keywords.some(k => item.title.toLowerCase().includes(k.toLowerCase()) || item.description.toLowerCase().includes(k.toLowerCase()))) {
      return false;
    }
    return true;
  });
  // Sorting
  if (sort === 'Oldest') filteredResults = [...filteredResults].reverse();
  // Pagination
  const resultsPerPage = 10;
  const totalPages = Math.max(1, Math.ceil(filteredResults.length / resultsPerPage));
  const pageResults = filteredResults.slice((activePage - 1) * resultsPerPage, activePage * resultsPerPage);

  // Remove keyword
  const handleRemoveKeyword = (kw: string) => setKeywords(keywords.filter(k => k !== kw));

  // Bookmark logic
  const handleBookmark = (id: number) => {
    setBookmark(prev => prev.includes(id)
      ? prev.filter(i => i !== id)
      : [...prev, id]
    );
  };

  // Remove AI summary
  const handleRemoveSummary = (id: number) => {
    setAiSummaries(aiSummaries.filter(s => s.id !== id));
  };

  // Open modal for "Read" button
  const handleOpenModal = (result) => {
    setModalResult(result);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setModalResult(null);
  };

  // Basic modal implementation
  function Modal({ onClose, result, aiSummaries }) {
    const summary = aiSummaries.find(s => s.title === result.title);
    return (
      <div className="fixed inset-0 z-40 bg-black/20 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 relative border border-[var(--color-lightest-green)] z-50">
          <button
            className="absolute top-2 right-3 text-xl text-gray-400 hover:text-red-400"
            aria-label="Close modal"
            onClick={onClose}
          >×</button>
          <div className="mb-3">
            <div className="text-xs text-gray-500 mb-2 flex items-center gap-1"><span>ℹ️</span> <span>AI summary</span></div>
            <div className="font-semibold text-base text-[var(--color-title)] mb-1">{result.title}</div>
            <div className="text-sm text-gray-700 mb-2">{summary ? summary.summary : result.description}</div>
            <div className="text-xs text-gray-400 mb-4">Sample content — verify with the original policy.</div>
            <button className="bg-[var(--color-logo-green)] text-white text-xs px-4 py-1 rounded-md font-medium shadow-sm self-start hover:shadow-md transition">
              View original policy
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-white font-sans">
      {modalOpen && modalResult && (
        <Modal onClose={handleCloseModal} result={modalResult} aiSummaries={aiSummaries} />
      )}

          <div className="flex flex-col w-full min-h-screen">
        {/* Main content split - Filter sidebar + Results area */}
        <div className="flex flex-col md:flex-row gap-6 p-4">

          {/* Sidebar: Filters */}
          <aside className="w-1/4 min-w-[220px] max-w-xs pt-2">
            <div className="bg-[var(--color-lightest-green)] rounded-xl p-4 mb-6 border border-[var(--color-lightest-green)]">
              <div className="mb-4">
                <span className="block text-sm font-medium mb-1 text-[var(--color-title)]">Keywords:</span>
                <div className="flex flex-wrap gap-1">
                  {keywords.map(kw => (
                    <span key={kw} className="flex items-center bg-white rounded-full px-3 py-1 mr-2 mb-2 text-xs border border-[var(--color-lightest-green)]">
                      {kw}
                      <button aria-label="remove keyword" onClick={() => handleRemoveKeyword(kw)} className="ml-2 text-gray-600 hover:text-red-500">×</button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium mb-1" htmlFor="jurisdiction">Jurisdiction:</label>
                <select id="jurisdiction" className="w-full py-1 px-2 rounded bg-white border border-[var(--color-lightest-green)] text-sm" value={jurisdiction} onChange={e => setJurisdiction(e.target.value)}>
                  <option>States</option>
                  <option>Counties</option>
                  <option>Cities</option>
                </select>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1" htmlFor="policyTopics">Policy Topics:</label>
                <select id="policyTopics" className="w-full py-1 px-2 rounded bg-white border border-[var(--color-lightest-green)] text-sm" value={policyTopic} onChange={e => setPolicyTopic(e.target.value)}>
                  <option>Value</option>
                  <option>Recycling</option>
                  <option>Safety</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" htmlFor="statusFilter">Status:</label>
                <select id="statusFilter" className="w-full py-1 px-2 rounded bg-white border border-[var(--color-lightest-green)] text-sm" value={status} onChange={e => setStatus(e.target.value)}>
                  <option>All</option>
                  <option>Proposed</option>
                  <option>In review</option>
                  <option>Enacted</option>
                  <option>Pending</option>
                </select>
              </div>
            </div>
          </aside>

          {/* Main results area */}
          <main className="flex-1 pt-2">
            {/* Query and sorts */}
            <div className="mb-2">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search policies..."
                className="w-full md:w-2/3 xl:w-1/2 px-3 py-2 rounded border border-[var(--color-lightest-green)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-logo-green)] text-sm"
              />
            </div>

            <div className="flex flex-row items-center gap-4 mb-4 flex-wrap">
              {(searchQuery || keywords.length > 0 || jurisdiction !== 'States' || policyTopic !== 'Value' || status !== 'All') && (
                <span className="bg-[var(--color-lightest-green)] px-3 py-1 rounded-full text-xs text-gray-700 flex items-center">
                  Filters applied
                  <button
                    className="ml-2 text-gray-500 hover:text-red-400 text-lg focus:outline-none"
                    aria-label="Clear query"
                    onClick={() => {
                      setSearchQuery('');
                      setKeywords([]);
                      setJurisdiction('States');
                      setPolicyTopic('Value');
                      setStatus('All');
                      setActivePage(1);
                    }}
                  >×</button>
                </span>
              )}
              <div className="flex gap-2 ml-auto">
                {['New', 'Oldest', 'Most Read'].map(opt => (
                  <button key={opt}
                    onClick={() => setSort(opt)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium border ${sort === opt ? 'border-[var(--color-logo-green)] bg-white' : 'border-[var(--color-lightest-green)] bg-[var(--color-lightest-green)] text-gray-600'} hover:bg-[var(--color-logo-green)]/10 transition`}
                  >{opt}</button>
                ))}
              </div>
            </div>

            {/* Result cards */}
            <ul className="flex flex-col gap-4">
              {pageResults.length > 0 ? pageResults.map(card => (
                <li key={card.id} className="bg-[var(--color-background)] rounded-xl border border-[var(--color-lightest-green)] flex flex-row min-h-[112px] shadow-xs p-5 relative">
                  {/* image placeholder */}
                  <div className="w-28 h-20 bg-[var(--color-lightest-green)] rounded-lg mr-4 flex items-center justify-center text-gray-300 text-2xl">
                    <span role="img" aria-label="placeholder">🖼️</span>
                  </div>
                  <div className="flex-1 flex flex-col gap-0.5">
                    <div className="flex flex-row items-start">
                      <span className="font-bold text-[var(--color-title)] text-base mr-2">{card.title}</span>
                      <span className={`ml-2 px-2 py-0.5 border text-[10px] rounded-full font-semibold ${statusBadgeStyles[card.status]}`}>{card.status}</span>
                      <button
                        className={`absolute top-3 right-3 text-lg ${bookmark.includes(card.id) ? 'text-[var(--color-logo-green)]' : 'text-gray-400'} hover:text-[var(--color-logo-green)]`}
                        aria-label="Bookmark policy"
                        onClick={() => handleBookmark(card.id)}
                        tabIndex={0}
                      >★</button>
                    </div>
                    <div className="text-xs text-gray-700 mb-1">{card.description}</div>
                    <div className="flex flex-row gap-2 flex-wrap text-xs text-gray-500">
                      <span>Topic: {card.topic}</span> <span>{card.source}</span> <span>{card.updated}</span>
                    </div>
                    <div className="mt-2">
                      <button className="bg-[var(--color-logo-green)] text-white text-xs px-4 py-1 rounded-md font-medium shadow-sm hover:shadow-md transition"
                        onClick={() => handleOpenModal(card)}
                      >Read →</button>
                    </div>
                  </div>
                </li>
              )) : (
                <li className="text-gray-400 px-2 py-8 text-center">No results found.</li>
              )}
            </ul>

            {/* Pagination */}
            <div className="flex flex-row justify-center items-center mt-8 gap-2 text-[13px]">
              <button
                className="px-2 py-1 rounded hover:bg-[var(--color-lightest-green)]"
                disabled={activePage === 1}
                onClick={() => setActivePage(p => Math.max(p - 1, 1))}
              >Previous</button>
              {[1,2,3,'...',67,68].map(pg =>
                typeof pg === 'number'
                  ? (
                    <button
                      key={pg}
                      className={`px-2 py-1 rounded ${activePage === pg ? 'bg-[var(--color-logo-green)] text-white font-semibold' : 'hover:bg-[var(--color-lightest-green)]'}`}
                      onClick={() => setActivePage(pg)}
                    >{pg}</button>
                  ) : <span key={pg} className="px-2">…</span>
              )}
              <button
                className="px-2 py-1 rounded hover:bg-[var(--color-lightest-green)]"
                disabled={activePage === totalPages}
                onClick={() => setActivePage(p => Math.min(p + 1, totalPages))}
              >Next</button>
            </div>
            <div className="text-[10px] mt-2 text-gray-400 text-center">Prototype content; sample titles and statuses are not verified legislation.</div>
          </main>
        </div>
      </div>

    </div>
  );
}
