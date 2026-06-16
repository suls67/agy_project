// State Management
let state = {
    releases: [],
    searchQuery: '',
    activeFilter: 'all',
    lastUpdated: ''
};

// DOM Elements
const elements = {
    btnRefresh: document.getElementById('btn-refresh'),
    lastUpdatedTime: document.getElementById('last-updated-time'),
    searchInput: document.getElementById('search-input'),
    btnClearSearch: document.getElementById('btn-clear-search'),
    filterBadgesList: document.getElementById('filter-badges-list'),
    feedTimeline: document.getElementById('feed-timeline'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    emptyState: document.getElementById('empty-state'),
    btnRetry: document.getElementById('btn-retry'),
    btnResetFilters: document.getElementById('btn-reset-filters'),
    toastContainer: document.getElementById('toast-container'),
    
    // Modal Elements
    tweetModal: document.getElementById('tweet-modal'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCount: document.getElementById('char-count'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    btnCancelTweet: document.getElementById('btn-cancel-tweet'),
    btnSendTweet: document.getElementById('btn-send-tweet')
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Event Listeners Setup
function setupEventListeners() {
    // Refresh & Retry
    elements.btnRefresh.addEventListener('click', () => fetchReleases(true));
    elements.btnRetry.addEventListener('click', () => fetchReleases(true));
    elements.btnResetFilters.addEventListener('click', resetFilters);
    
    // Search
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.btnClearSearch.addEventListener('click', clearSearch);
    
    // Filters
    elements.filterBadgesList.addEventListener('click', handleFilterClick);
    
    // Modal Events
    elements.btnCloseModal.addEventListener('click', closeTweetModal);
    elements.btnCancelTweet.addEventListener('click', closeTweetModal);
    elements.tweetTextarea.addEventListener('input', handleTweetTextareaInput);
    
    // Close modal on click outside
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) {
            closeTweetModal();
        }
    });
}

// Fetch Releases from API
async function fetchReleases(forceRefresh = false) {
    showLoading();
    setSpinnerState(true);
    
    try {
        const url = forceRefresh ? '/api/releases?refresh=true' : '/api/releases';
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (!data.success) {
            throw new Error(data.error || 'Failed to fetch release notes.');
        }
        
        state.releases = data.releases;
        state.lastUpdated = data.last_updated;
        
        updateLastUpdatedDisplay();
        renderTimeline();
        
        if (forceRefresh) {
            showToast('Release notes successfully refreshed!', 'success');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showError(error.message);
        showToast('Error refreshing release notes.', 'error');
    } finally {
        setSpinnerState(false);
    }
}

// UI State Toggles
function showLoading() {
    elements.loadingState.classList.remove('hidden');
    elements.feedTimeline.classList.add('hidden');
    elements.errorState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
}

function setSpinnerState(isSpinning) {
    const spinner = elements.btnRefresh.querySelector('.spinner-icon');
    if (isSpinning) {
        spinner.classList.add('spinning');
        elements.btnRefresh.disabled = true;
    } else {
        spinner.classList.remove('spinning');
        elements.btnRefresh.disabled = false;
    }
}

function showError(msg) {
    elements.errorMessage.textContent = msg;
    elements.loadingState.classList.add('hidden');
    elements.feedTimeline.classList.add('hidden');
    elements.errorState.classList.remove('hidden');
    elements.emptyState.classList.add('hidden');
}

function updateLastUpdatedDisplay() {
    if (state.lastUpdated) {
        elements.lastUpdatedTime.textContent = state.lastUpdated;
    } else {
        elements.lastUpdatedTime.textContent = 'Never';
    }
}

// Search and Filter Handlers
function handleSearchInput(e) {
    state.searchQuery = e.target.value.toLowerCase().trim();
    if (state.searchQuery.length > 0) {
        elements.btnClearSearch.style.display = 'block';
    } else {
        elements.btnClearSearch.style.display = 'none';
    }
    renderTimeline();
}

function clearSearch() {
    elements.searchInput.value = '';
    state.searchQuery = '';
    elements.btnClearSearch.style.display = 'none';
    renderTimeline();
}

function handleFilterClick(e) {
    const badge = e.target.closest('.badge-filter');
    if (!badge) return;
    
    // Update active badge styling
    elements.filterBadgesList.querySelectorAll('.badge-filter').forEach(btn => {
        btn.classList.remove('active');
    });
    badge.classList.add('active');
    
    state.activeFilter = badge.dataset.filter;
    renderTimeline();
}

function resetFilters() {
    clearSearch();
    // Set active badge to "All"
    elements.filterBadgesList.querySelectorAll('.badge-filter').forEach(btn => {
        if (btn.dataset.filter === 'all') {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    state.activeFilter = 'all';
    renderTimeline();
}

// Render Timeline Content
function renderTimeline() {
    elements.loadingState.classList.add('hidden');
    elements.errorState.classList.add('hidden');
    
    let totalRenderedNotes = 0;
    elements.feedTimeline.innerHTML = '';
    
    state.releases.forEach(release => {
        // Filter the notes inside this release entry
        const filteredNotes = release.notes.filter(note => {
            const matchesFilter = state.activeFilter === 'all' || 
                                  note.type.toLowerCase() === state.activeFilter;
            
            const matchesSearch = state.searchQuery === '' || 
                                  note.type.toLowerCase().includes(state.searchQuery) ||
                                  note.text.toLowerCase().includes(state.searchQuery) ||
                                  release.title.toLowerCase().includes(state.searchQuery);
                                  
            return matchesFilter && matchesSearch;
        });
        
        if (filteredNotes.length > 0) {
            totalRenderedNotes += filteredNotes.length;
            
            // Create timeline group
            const groupDiv = document.createElement('div');
            groupDiv.className = 'timeline-group';
            
            // Create group header
            const headerDiv = document.createElement('div');
            headerDiv.className = 'timeline-date-header';
            headerDiv.innerHTML = `
                <div class="timeline-date-title">
                    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 0.95rem; height: 0.95rem;">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    <span>${release.title}</span>
                </div>
            `;
            groupDiv.appendChild(headerDiv);
            
            // Create cards
            filteredNotes.forEach(note => {
                const cardDiv = document.createElement('article');
                cardDiv.className = 'note-card';
                cardDiv.id = `card-${note.id}`;
                
                const noteTypeClass = note.type.toLowerCase();
                
                cardDiv.innerHTML = `
                    <div class="card-header">
                        <div class="card-badge-container">
                            <span class="badge badge-type ${noteTypeClass}">${note.type}</span>
                        </div>
                    </div>
                    <div class="card-body">
                        ${note.html}
                    </div>
                    <div class="card-footer">
                        <button class="btn-card-action btn-copy-text" data-id="${note.id}" title="Copy description text">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon" style="width: 0.85rem; height: 0.85rem;">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                            </svg>
                            <span>Copy</span>
                        </button>
                        <button class="btn-card-action btn-share-tweet" data-id="${note.id}" title="Tweet about this release">
                            <svg class="icon-twitter" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                            <span>Tweet</span>
                        </button>
                    </div>
                `;
                
                // Add event listeners inside cards
                cardDiv.querySelector('.btn-copy-text').addEventListener('click', () => copyNoteText(note));
                cardDiv.querySelector('.btn-share-tweet').addEventListener('click', () => openTweetModal(release, note));
                
                groupDiv.appendChild(cardDiv);
            });
            
            elements.feedTimeline.appendChild(groupDiv);
        }
    });
    
    if (totalRenderedNotes === 0) {
        elements.feedTimeline.classList.add('hidden');
        elements.emptyState.classList.remove('hidden');
    } else {
        elements.feedTimeline.classList.remove('hidden');
        elements.emptyState.classList.add('hidden');
    }
}

// Action: Copy Note Text to Clipboard
async function copyNoteText(note) {
    try {
        await navigator.clipboard.writeText(note.text);
        showToast('Release text copied to clipboard!', 'success');
    } catch (err) {
        console.error('Failed to copy text: ', err);
        showToast('Failed to copy text.', 'error');
    }
}

// Action: Tweet Composer Modal Logic
function openTweetModal(release, note) {
    // Generate preset tweet text: Title/Date + Type + Summary + link
    const cleanText = note.text.replace(/\s+/g, ' ');
    const hashtag = ` #BigQuery #GoogleCloud`;
    const shareLink = `\n${note.share_url}`;
    
    // Calculate space left for the main description text
    // 280 - link length - hashtags length - headers
    const prefix = `📢 BigQuery Update (${release.title}) - [${note.type}]: `;
    const budget = 280 - prefix.length - hashtag.length - shareLink.length;
    
    let descriptionText = cleanText;
    if (descriptionText.length > budget) {
        descriptionText = descriptionText.substring(0, budget - 3) + '...';
    }
    
    const initialTweet = `${prefix}${descriptionText}${hashtag}${shareLink}`;
    
    elements.tweetTextarea.value = initialTweet;
    updateCharCounter();
    
    // Bind Send/Tweet action
    elements.btnSendTweet.onclick = () => sendTweet(initialTweet);
    
    elements.tweetModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // Lock background scroll
    elements.tweetTextarea.focus();
}

function closeTweetModal() {
    elements.tweetModal.classList.add('hidden');
    document.body.style.overflow = ''; // Release background scroll
}

function handleTweetTextareaInput() {
    updateCharCounter();
}

function updateCharCounter() {
    const len = elements.tweetTextarea.value.length;
    elements.charCount.textContent = len;
    
    // Style adjustments for thresholds
    elements.charCount.classList.remove('warning', 'danger');
    if (len > 280) {
        elements.charCount.classList.add('danger');
        elements.btnSendTweet.disabled = true;
    } else if (len > 250) {
        elements.charCount.classList.add('warning');
        elements.btnSendTweet.disabled = false;
    } else {
        elements.btnSendTweet.disabled = false;
    }
}

function sendTweet(fallbackText) {
    const tweetText = elements.tweetTextarea.value;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(url, '_blank', 'width=550,height=420,toolbar=0,status=0');
    closeTweetModal();
    showToast('Redirected to Twitter to publish!', 'success');
}

// Toast Notifications System
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconSvg = '';
    if (type === 'success') {
        iconSvg = `
            <svg viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="icon" style="width: 1.2rem; height: 1.2rem;">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
        `;
    } else {
        iconSvg = `
            <svg viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="icon" style="width: 1.2rem; height: 1.2rem;">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
        `;
    }
    
    toast.innerHTML = `
        ${iconSvg}
        <div class="toast-content">${message}</div>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    // Fade out and remove
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px) scale(0.95)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3000);
}
