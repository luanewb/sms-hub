import React from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";

const features = [
  {
    title: "Activation workflow",
    body: "Reserve a number, wait for status updates, receive an OTP, and inspect activation history."
  },
  {
    title: "HeroSMS adapter ready",
    body: "The backend has a provider interface prepared for approved HeroSMS credentials."
  },
  {
    title: "Billing path prepared",
    body: "Wallet records and activation pricing are structured for Google Play purchase records."
  },
  {
    title: "Compliance-first copy",
    body: "Product language focuses on legitimate verification, second-number privacy, and acceptable use."
  }
];

const steps = [
  "Select a country with available inventory.",
  "Choose the service that needs verification.",
  "Reserve a temporary number using wallet credits.",
  "Wait for the OTP and copy it into the signup flow."
];

function PhonePreview() {
  return (
    <div className="phone" aria-label="SMS Verify Hub mobile app preview">
      <div className="phoneTop">
        <span>SMS Verify Hub</span>
        <strong>$12.50</strong>
      </div>
      <div className="phoneHero">
        <small>Temporary numbers</small>
        <h2>Google verification</h2>
        <p>United States number reserved. OTP arriving soon.</p>
      </div>
      <div className="timer">00:08</div>
      <div className="previewCard">
        <span>Phone number</span>
        <strong>+1 202 482 1094</strong>
      </div>
      <div className="previewCard accent">
        <span>OTP code</span>
        <strong>739204</strong>
      </div>
      <div className="previewButton">Copy OTP</div>
    </div>
  );
}

function App() {
  return (
    <main>
      <nav className="nav">
        <a href="#top" className="brand">
          SMS Verify Hub
        </a>
        <div>
          <a href="#features">Features</a>
          <a href="#integration">Integration</a>
          <a href="#legal">Legal</a>
        </div>
      </nav>

      <section id="top" className="hero section">
        <div className="heroCopy">
          <p className="eyebrow">HeroSMS-ready product</p>
          <h1>Temporary second numbers for legitimate verification.</h1>
          <p className="lead">
            A working mobile MVP with a clean provider adapter for HeroSMS credentials and managed wallet credits.
          </p>
          <div className="ctaRow">
            <a className="primaryCta" href="#integration">
              View integration plan
            </a>
            <a className="secondaryCta" href="mailto:hello@smsverifyhub.com">
              Contact founder
            </a>
          </div>
        </div>
        <PhonePreview />
      </section>

      <section id="features" className="section features">
        <div className="sectionIntro">
          <p className="eyebrow">MVP scope</p>
          <h2>Built to prove the product before provider approval.</h2>
          <p>
            The app covers the core activation flow while provider credentials and Play Console billing access are finalized.
          </p>
        </div>
        <div className="featureGrid">
          {features.map((feature) => (
            <article className="feature" key={feature.title}>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section workflow">
        <div className="workflowPanel">
          <div>
            <p className="eyebrow">User flow</p>
            <h2>Four actions from catalog to OTP.</h2>
          </div>
          <ol>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      </section>

      <section id="integration" className="section split">
        <div>
          <p className="eyebrow">Provider architecture</p>
          <h2>Local provider now, HeroSMS next.</h2>
          <p>
            The mobile app talks only to our backend. The backend owns pricing, wallet updates, activation status, refund logic, and the provider adapter.
          </p>
        </div>
        <div className="codePanel">
          <span>SmsProvider</span>
          <strong>listCountries()</strong>
          <strong>listServices(country)</strong>
          <strong>createActivation()</strong>
          <strong>getActivationStatus()</strong>
          <strong>cancelActivation()</strong>
        </div>
      </section>

      <section id="legal" className="section legal">
        <div>
          <p className="eyebrow">Acceptable use</p>
          <h2>Positioned for legitimate verification only.</h2>
        </div>
        <div className="legalGrid">
          <article>
            <h3>Privacy</h3>
            <p>
              Users can use a temporary second number instead of exposing a personal phone number during a valid signup.
            </p>
          </article>
          <article>
            <h3>Restrictions</h3>
            <p>
              The product does not promote spam, impersonation, fraud, harassment, or automated account abuse.
            </p>
          </article>
          <article>
            <h3>Provider status</h3>
            <p>
              The backend is ready to switch to HeroSMS after partnership approval and API credentials are available.
            </p>
          </article>
        </div>
      </section>

      <footer>
        <strong>SMS Verify Hub</strong>
        <span>Contact: hello@smsverifyhub.com</span>
      </footer>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
