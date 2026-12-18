import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Header from '../Header';
import Footer from '../Footer';
import FooterCopyRight from '../FooterCopyRight';
import { API_ENDPOINTS, getApiUrl } from '../../utils/apiConfig';
import { useLanguage } from '../../context/LanguageContext';

const FAQ = () => {
  const { lang } = useLanguage();
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [openIds, setOpenIds] = useState([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let isCancelled = false;

    const fetchFaqs = async () => {
      try {
        setLoading(true);
        setError('');
        const faqsUrl = API_ENDPOINTS.FAQS || getApiUrl('/api/public/faqs');
        const { data } = await axios.get(faqsUrl, {
          params: {
            lang: lang || 'en',
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
          },
        });

        if (isCancelled) return;

        if (data?.success) {
          const list = Array.isArray(data.data) ? data.data : [];
          setFaqs(list);
          if (list.length > 0) {
            const firstId = list[0].id || list[0]._id;
            setOpenIds((prev) => (prev.length === 0 ? [firstId] : prev));
          }
        } else {
          setFaqs([]);
          setError(data?.message || '');
        }
      } catch (err) {
        if (isCancelled) return;
        setFaqs([]);
        setError(err.response?.data?.message || err.message || 'Failed to load FAQs.');
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchFaqs();
    return () => {
      isCancelled = true;
    };
  }, [lang, debouncedSearch]);

  const toggleFaq = (id) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="cms-page-wrapper">
      <Header />

      {/* Compact Image Breadcrumbs Section */}
      <section className="breadcrumbs-main-info-area">
        <div className="container">
          <div className="row">
            <div className="col-xl-12 col-lg-12 col-md-12">
              <div className="breadcrumbs-main-content">
                <h2>Frequently Asked Questions</h2>
                <ul>
                  <li>
                    <Link to="/">Home</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>FAQ</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Main Content Section */}
      <section className="cms-section-area">
        <div className="container">
          {/* Section Heading */}
          <div className="cms-heading-block">
            <span className="cms-badge-pill">
              <i className="fa-solid fa-circle-question" /> HELP &amp; SUPPORT
            </span>
            <h2>Your Maldives Travel Questions Answered</h2>
            <p>
              Find clear, straightforward answers about booking authentic island guesthouses,
              organizing speedboats, and navigating local Maldives regulations.
            </p>
          </div>

          {/* Search Filter Control */}
          <div className="faq-filter-controls-wrap">
            <div className="faq-search-box">
              <i className="fa-solid fa-magnifying-glass search-icon" />
              <input
                type="text"
                placeholder="Search your question (e.g. booking, cancellation, speedboat)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="faq-search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  &times;
                </button>
              )}
            </div>
          </div>

          {/* FAQ Accordion List */}
          <div className="faq-accordion-container">
            {loading ? (
              <div className="text-center p-5 bg-white rounded-3 border">
                <div className="spinner-border text-warning mb-2" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="text-muted small mb-0">Loading FAQs...</p>
              </div>
            ) : error ? (
              <div className="alert alert-danger mb-0">{error}</div>
            ) : faqs.length === 0 ? (
              <div className="text-center p-5 bg-white rounded-3 border">
                <i className="fa-solid fa-magnifying-glass text-muted fs-1 mb-3" />
                <h4 className="fw-bold">No matching questions found</h4>
                <p className="text-muted">
                  Try searching with different keywords or clear your search.
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-teal mt-2"
                    onClick={() => setSearchQuery('')}
                    style={{ color: '#F29E4C', borderColor: '#F29E4C' }}
                  >
                    View All Questions
                  </button>
                )}
              </div>
            ) : (
              faqs.map((faq) => {
                const faqId = faq.id || faq._id;
                const isOpen = openIds.includes(faqId);
                return (
                  <div className="faq-modern-card" key={faqId}>
                    <button
                      type="button"
                      className={`faq-card-header ${isOpen ? 'open' : ''}`}
                      onClick={() => toggleFaq(faqId)}
                      aria-expanded={isOpen}
                    >
                      <div className="faq-question-title">
                        <span className="faq-q-badge">Q</span>
                        <span>{faq.question}</span>
                      </div>
                      <i className="fa-solid fa-chevron-down faq-chevron" />
                    </button>
                    {isOpen && <div className="faq-card-body">{faq.answer}</div>}
                  </div>
                );
              })
            )}
          </div>

          {/* Still Have Questions Box */}
          <div className="faq-still-help-box">
            <div className="faq-help-text">
              <h3>Still Have Questions About Maldives?</h3>
              <p>
                Can&apos;t find the answer you need? Our on-island concierge team in Malé is here to assist 24/7.
              </p>
            </div>
            <div className="faq-help-buttons">
              <a
                href="https://wa.me/9607791234"
                target="_blank"
                rel="noopener noreferrer"
                className="faq-btn-whatsapp"
              >
                <i className="fa-brands fa-whatsapp" /> Chat on WhatsApp
              </a>
              <Link to="/contact-us" className="faq-btn-contact">
                <i className="fa-solid fa-envelope" /> Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <FooterCopyRight />
    </div>
  );
};

export default FAQ;
