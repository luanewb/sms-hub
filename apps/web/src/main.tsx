import React from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";

const features = [
  {
    title: "Mock activations now",
    body: "Reserve a number, wait for status updates, receive a demo OTP, and inspect activation history."
  },
  {
    title: "HeroSMS adapter ready",
    body: "The backend has a provider interface and a HeroSMS stub waiting for approved credentials."
  },
  {
    title: "Billing path prepared",
    body: "Demo credits mirror future Google Play purchase records without blocking the MVP."
  },
  {
    title: "Compliance-first copy",
    body: "Product language focuses on legitimate verification, second-number privacy, and acceptable use."
  }
];

const steps = [
  "Select a country with available inventory.",
  "Choose the service that needs verification.",
  "Reserve a temporary number using demo credits.",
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
        <strong>+1 555 482 1094</strong>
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
          <p className="eyebrow">HeroSMS-ready demo product</p>
          <h1>Temporary second numbers for legitimate verification.</h1>
          <p className="lead">
            A working mobile MVP with mock SMS activations today and a clean provider adapter for HeroSMS credentials later.
          </p>
          <div className="ctaRow">
            <a className="primaryCta" href="#integration">
              View integration plan
            </a>
            <a className="secondaryCta" href="mailto:hello@smsverifyhub.example">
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
            The demo acts like a real activation app, but it does not require a HeroSMS API key or Play Console billing access yet.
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
          <h2>Mock mode now, HeroSMS later.</h2>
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
            <h3>Demo disclosure</h3>
            <p>
              This version uses mock activations while HeroSMS partnership approval and API credentials are pending.
            </p>
          </article>
        </div>
      </section>

      <footer>
        <strong>SMS Verify Hub</strong>
        <span>Contact: hello@smsverifyhub.example</span>
      </footer>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
