import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Header from '../Header';
import Footer from '../Footer';
import FooterCopyRight from '../FooterCopyRight';
import { API_ENDPOINTS, getApiUrl } from '../../utils/apiConfig';
import { useLanguage } from '../../context/LanguageContext';

const TermAndConditions = () => {
  const { lang } = useLanguage();
  const [termsData, setTermsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isCancelled = false;

    const fetchTerms = async () => {
      try {
        setLoading(true);
        setError('');
        const url =
          API_ENDPOINTS.TERMS_CONDITIONS || getApiUrl('/api/public/terms-conditions');
        const { data } = await axios.get(url, {
          params: { lang: lang || 'en' },
        });

        if (isCancelled) return;

        if (data?.success && data?.data) {
          setTermsData(data.data);
        } else {
          setTermsData(null);
          setError(data?.message || 'Unable to load Terms & Conditions.');
        }
      } catch (err) {
        if (isCancelled) return;
        setTermsData(null);
        setError(
          err.response?.data?.message || err.message || 'Unable to load Terms & Conditions.'
        );
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchTerms();
    return () => {
      isCancelled = true;
    };
  }, [lang]);

  const formattedDate = termsData?.lastUpdated
    ? new Date(termsData.lastUpdated).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';
  const sections = Array.isArray(termsData?.sections) ? termsData.sections : [];

  return (
    <div className="cms-page-wrapper">
      <Header />

      {/* Compact Image Breadcrumbs Section */}
      <section className="breadcrumbs-main-info-area">
        <div className="container">
          <div className="row">
            <div className="col-xl-12 col-lg-12 col-md-12">
              <div className="breadcrumbs-main-content">
                <h2>{termsData?.title || 'Terms & Conditions'}</h2>
                <ul>
                  <li>
                    <Link to="/">Home</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>{termsData?.title || 'Terms & Conditions'}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Terms & Conditions Main Section */}
      <section className="cms-section-area">
        <div className="container">
          {/* Section Heading */}
          <div className="cms-heading-block">
            <span className="cms-badge-pill">
              <i className="fa-solid fa-file-contract" /> LEGAL TERMS
            </span>
            <h2>{termsData?.title || 'Terms & Conditions'}</h2>
            {termsData?.content && <p>{termsData.content}</p>}
          </div>

          <div className="cms-legal-layout-container">
            <div className="row justify-content-center">
              <div className="col-xl-10 col-lg-11 col-12">
                <div className="cms-content-card">
                  {loading ? (
                    <div className="text-center py-5">
                      <div className="spinner-border text-warning mb-2" role="status">
                        <span className="visually-hidden">Loading...</span>
                      </div>
                      <p className="text-muted small mb-0">Loading Terms &amp; Conditions...</p>
                    </div>
                  ) : error ? (
                    <div className="alert alert-danger mb-0">{error}</div>
                  ) : (
                    <>
                      {/* Document Header Banner */}
                      <div className="cms-content-header-banner">
                        <div className="cms-banner-info">
                          <h3>{termsData?.title || 'Terms & Conditions'}</h3>
                          {formattedDate && <p>Last Updated: {formattedDate}</p>}
                        </div>
                        <span className="cms-version-badge">Active</span>
                      </div>

                      {termsData?.content && (
                        <div className="cms-doc-section">
                          <p>{termsData.content}</p>
                        </div>
                      )}

                      {sections.map((sec, idx) => (
                        <div className="cms-doc-section" key={sec.heading || idx}>
                          <h3 className="cms-doc-title">
                            <span className="section-num">{idx + 1}.</span> {sec.heading}
                          </h3>
                          <p>{sec.content}</p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <FooterCopyRight />
    </div>
  );
};

export default TermAndConditions;
