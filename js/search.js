/**
 * Search Implementation using Pagefind API with Custom Blog Card Templates
 * Uses the Pagefind API directly to render custom HTML instead of PagefindUI
 */

// Pagefind metadata is site-authored, but escape it all the same: a stray
// quote or angle bracket in a title must not break the card markup.
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Initialize search when DOM is ready
document.addEventListener("DOMContentLoaded", async () => {
  const searchContainer = document.getElementById("search");
  if (!searchContainer) {
    console.error("Search element not found");
    return;
  }

  console.debug("Initializing custom Pagefind search...");

  // Initialize Pagefind
  await initializePagefind();

  async function initializePagefind() {
    try {
      console.debug("Loading Pagefind...");

      // Import Pagefind dynamically
      const pagefind = await import("/pagefind/pagefind.js");

      // Store in window for global access
      window.pagefind = pagefind;

      console.debug(
        "Pagefind loaded successfully, creating search interface...",
      );
      createSearchInterface();
    } catch (error) {
      console.error("Failed to load Pagefind:", error);
      // Fallback: create basic search interface with error message
      createSearchInterface(true);
    }
  }

  /**
   * Create the search input and results container
   */
  function createSearchInterface(hasError = false) {
    searchContainer.innerHTML = `
      <div class="search-input-wrapper">
        <i class="ph ph-magnifying-glass search-input-icon" aria-hidden="true"></i>
        <input 
          type="search" 
          id="search-input" 
          class="search-input" 
          placeholder="Search articles..."
          autocomplete="off"
          aria-label="Search articles"
          ${hasError ? "disabled" : ""}
        >
      </div>
      <div id="search-results-count" class="search-results-count" aria-live="polite"></div>
      <div id="search-results" class="search-results" role="region" aria-label="Search results">
        ${hasError ? '<p class="search-message"><i class="ph ph-x-circle" aria-hidden="true"></i> Search is currently unavailable</p>' : ""}
      </div>
    `;

    if (hasError) return;

    const searchInput = document.getElementById("search-input");
    const searchResults = document.getElementById("search-results");
    const searchResultsCount = document.getElementById("search-results-count");

    let searchTimeout;

    // Add event listener for search input
    searchInput.addEventListener("input", (e) => {
      clearTimeout(searchTimeout);
      const query = e.target.value.trim();

      if (query.length === 0) {
        searchResults.replaceChildren();
        searchResultsCount.textContent = "";
        return;
      }

      if (query.length < 2) {
        searchResults.innerHTML =
          '<p class="search-message"><i class="ph ph-info" aria-hidden="true"></i> Type at least 2 characters to search...</p>';
        searchResultsCount.textContent = "";
        return;
      }

      // Debounce the search
      searchTimeout = setTimeout(() => {
        performSearch(query);
      }, 300);
    });
  }

  /**
   * Perform search using Pagefind API
   */
  async function performSearch(query) {
    const searchResults = document.getElementById("search-results");
    const searchResultsCount = document.getElementById("search-results-count");

    try {
      searchResults.innerHTML =
        '<p class="search-message"><i class="ph ph-spinner ph-spin" aria-hidden="true"></i> Searching...</p>';
      searchResultsCount.textContent = "";

      // Check if Pagefind is available
      if (!window.pagefind) {
        throw new Error("Pagefind is not loaded");
      }

      // Perform the search using Pagefind API
      const search = await window.pagefind.search(query);

      if (search.results.length === 0) {
        searchResults.innerHTML =
          '<p class="search-message"><i class="ph ph-x-circle" aria-hidden="true"></i> No results found</p>';
        searchResultsCount.textContent = '0 results for "' + query + '"';
        return;
      }

      // Load the first 10 results
      const resultLimit = Math.min(search.results.length, 10);
      const results = await Promise.all(
        search.results.slice(0, resultLimit).map((r) => r.data()),
      );

      // Render results as blog cards
      renderBlogCards(results);
      searchResultsCount.textContent = `${search.results.length} result${search.results.length !== 1 ? "s" : ""} for "${query}"`;
    } catch (error) {
      console.error("Search error:", error);
      if (error.message.includes("Pagefind is not loaded")) {
        searchResults.innerHTML =
          '<p class="search-message"><i class="ph ph-spinner ph-spin" aria-hidden="true"></i> Search is loading. Please try again in a moment.</p>';
      } else {
        searchResults.innerHTML =
          '<p class="search-message"><i class="ph ph-warning" aria-hidden="true"></i> Search failed. Please try again.</p>';
      }
      searchResultsCount.textContent = "";
    }
  }

  /**
   * Render search results as blog cards
   */
  function renderBlogCards(results) {
    const searchResults = document.getElementById("search-results");

    const blogCardsHTML = results
      .map((result) => {
        return createBlogCard(result);
      })
      .join("");

    searchResults.innerHTML = blogCardsHTML;
  }

  /**
   * Create individual blog card HTML
   */
  function createBlogCard(result) {
    // Extract metadata
    const title = result.meta.title || extractTitleFromContent(result.content);
    const url = result.url;

    // Process excerpt with better cleaning
    let excerpt;
    if (result.meta?.custom_excerpt) {
      // Use custom excerpt from meta - it's already clean from blogExcerpt filter
      excerpt = result.meta.custom_excerpt.trim();
    } else if (result.excerpt) {
      // Use Pagefind's generated excerpt as fallback and clean it
      excerpt = cleanExcerpt(result.excerpt);
    } else {
      // Generate excerpt from content as last resort
      excerpt = extractExcerpt(result.content);
    }

    let categories = [];
    if (result.meta?.categories) {
      categories = result.meta.categories
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
    } else if (result.meta?.category) {
      categories = [result.meta.category.trim()];
    } else {
      const fromUrl = extractCategoryFromUrl(url);
      if (fromUrl) categories = [fromUrl];
    }

    const date =
      result.meta.date || extractDateFromUrl(url) || getCurrentDate();

    // Format the date
    const formattedDate = formatDate(date);

    // Create category tags if available
    const categoryTags =
      categories.length > 0 ? createCategoryTags(categories) : "";

    return `
      <article class="blog-post-card" itemscope itemtype="https://schema.org/BlogPosting">
        <header>
          <h2 class="blog-post-title" itemprop="headline">
            <a href="${escapeHtml(url)}" itemprop="url">${escapeHtml(title)}</a>
          </h2>
          ${categoryTags}
        </header>
        <div class="blog-post-excerpt" itemprop="description">
          <p class="blog-post-excerpt">${escapeHtml(excerpt)}</p>
        </div>
        <footer class="blog-post-meta">
          <p class="blog-post-date">
            <em>Published on 
              <time datetime="${escapeHtml(date)}" itemprop="datePublished" data-pagefind-meta="date">
                ${escapeHtml(formattedDate)}
              </time>
            </em>
          </p>
        </footer>
        <meta itemprop="author" content="Mike Henke">
      </article>
    `;
  }

  /**
   * Extract title from content if not in meta
   */
  function extractTitleFromContent(content) {
    const titleMatch = content.match(/<h1[^>]*>(.*?)<\/h1>/i);
    if (titleMatch) {
      return titleMatch[1].replace(/<[^>]*>/g, "").trim();
    }
    return "Untitled";
  }

  /**
   * Clean and format excerpt text
   */
  function cleanExcerpt(excerpt) {
    if (!excerpt) return "";

    // Remove HTML tags
    let cleaned = excerpt.replace(/<[^>]*>/g, " ");

    // Remove extra whitespace and normalize spaces
    cleaned = cleaned.replace(/\s+/g, " ").trim();

    // Remove quotes that might wrap the content
    cleaned = cleaned.replace(/^["']|["']$/g, "");

    // Remove common unwanted prefixes/suffixes
    cleaned = cleaned.replace(/^(I am doing a|This is|Here is|In this)/i, "");

    // Truncate if too long
    if (cleaned.length > 150) {
      // Find the last complete word before 150 characters
      const truncated = cleaned.substring(0, 150);
      const lastSpace = truncated.lastIndexOf(" ");
      cleaned =
        lastSpace > 120
          ? truncated.substring(0, lastSpace) + "..."
          : truncated + "...";
    }

    return cleaned;
  }

  /**
   * Extract excerpt from content
   */
  function extractExcerpt(content) {
    // Remove HTML tags and get first 150 characters
    const plainText = content
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return cleanExcerpt(plainText);
  }

  /**
   * Extract date from URL
   */
  function extractDateFromUrl(url) {
    // Look for date patterns in URL like /2023/01/15/ or /2023-01-15/
    const dateRegex = /\/(\d{4})[-/](\d{2})[-/](\d{2})\//;
    const match = url.match(dateRegex);

    if (match) {
      return `${match[1]}-${match[2]}-${match[3]}`;
    }

    // Try to extract year from path
    const yearRegex = /\/(\d{4})\//;
    const yearMatch = url.match(yearRegex);

    if (yearMatch) {
      return `${yearMatch[1]}-01-01`;
    }

    return null;
  }

  /**
   * Extract category from URL
   */
  function extractCategoryFromUrl(url) {
    const pathSegments = url.split("/").filter((segment) => segment.length > 0);

    // Look for category in URL path
    const categoryIndex = pathSegments.findIndex(
      (segment) => segment === "category",
    );
    if (categoryIndex !== -1 && pathSegments[categoryIndex + 1]) {
      return pathSegments[categoryIndex + 1];
    }

    // Check for common categories in the URL
    const commonCategories = [
      "ColdFusion",
      "JavaScript",
      "Eclipse",
      "CFWheels",
      "Development",
    ];
    for (const category of commonCategories) {
      if (url.toLowerCase().includes(category.toLowerCase())) {
        return category;
      }
    }

    return null;
  }

  /**
   * Get current date in ISO format
   */
  function getCurrentDate() {
    return new Date().toISOString().split("T")[0];
  }

  /**
   * Create category tags HTML
   */
  function createCategoryTags(categories) {
    if (!categories || categories.length === 0) {
      return "";
    }

    const categoryElements = categories
      .map(
        (category) =>
          `<a href="/category/${escapeHtml(category.trim())}/" class="category-tag">${escapeHtml(category)}</a>`,
      )
      .join("");

    return `<div class="blog-post-categories">${categoryElements}</div>`;
  }

  /**
   * Format date for display
   */
  function formatDate(dateString) {
    try {
      // Date-only strings parse as UTC midnight; append a local time so the
      // displayed calendar date matches the source instead of shifting a day
      // in negative UTC offsets.
      const date = new Date(
        dateString.length === 10 ? dateString + "T00:00:00" : dateString,
      );
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return dateString;
    }
  }
});
