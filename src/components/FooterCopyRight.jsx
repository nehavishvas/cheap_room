import React from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";

const FooterCopyRight = () => {
  const { t } = useLanguage();

  return (
    <section className="copyright-info-main-area simple-teal-copyright">
      <div className="container">
        <div className="row align-items-center">
          <div className="col-xl-6 col-lg-6 col-md-6 col-sm-12">
            <div className="copyright-detail-info-area">
              <p>{t("copyrightText")}</p>
            </div>
          </div>
          <div className="col-xl-6 col-lg-6 col-md-6 col-sm-12">
            <div className="copyright-content-social-link">
              <Link to="/faq">{t("faq")}</Link>
              <span className="copyright-sep">•</span>
              <Link to="/privacy-policy">{t("privacyPolicy")}</Link>
              <span className="copyright-sep">•</span>
              <Link to="/termandconditions">{t("termsConditions")}</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FooterCopyRight;
