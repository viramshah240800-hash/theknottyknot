import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import ProductGrid from "./components/ProductGrid.jsx";
import NotificationBell from "./components/NotificationBell.jsx";
import RequireAdmin from "./components/RequireAdmin.jsx";
import RequireAuth from "./components/RequireAuth.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { BrandingProvider, useBranding } from "./context/BrandingContext.jsx";
import { CartProvider, useCart } from "./context/CartContext.jsx";
import "./css/app.css";
import AccountPage from "./pages/AccountPage.jsx";
import AdminBraceletBuilderPage from "./pages/AdminBraceletBuilderPage.jsx";
import AdminCategoriesPage from "./pages/AdminCategoriesPage.jsx";
import AdminDashboardPage, {
  AdminCarouselSettingsPage,
  AdminLogoSettingsPage,
} from "./pages/AdminDashboardPage.jsx";
import AdminOrdersPage from "./pages/AdminOrdersPage.jsx";
import BraceletBuilderPage from "./pages/BraceletBuilderPage.jsx";
import CartPage from "./pages/CartPage.jsx";
import CheckoutPage from "./pages/CheckoutPage.jsx";
import OrderSuccessPage from "./pages/OrderSuccessPage.jsx";
import { getCategories, getProducts } from "./services/catalog.js";
import LoginPage from "./pages/LoginPage.jsx";
import ProductDetailPage from "./pages/ProductDetailPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ShopPage from "./pages/ShopPage.jsx";

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [logoutError, setLogoutError] = useState("");
  const {
    user,
    isLoading: isAuthLoading,
    authError,
    logout,
  } = useAuth();
  const { logoUrl } = useBranding();
  const { itemCount } = useCart();

  function closeMenu() {
    setMenuOpen(false);
  }

  async function handleLogout() {
    setLogoutError("");

    try {
      await logout();
      closeMenu();
    } catch {
      setLogoutError("We could not sign you out. Please try again.");
    }
  }

  return (
    <>
      {announcementVisible && (
        <div className="announcement">
          <span>Handmade with Love · Crochet made just for you</span>
          <button
            type="button"
            className="announcement-dismiss"
            aria-label="Dismiss announcement"
            onClick={() => setAnnouncementVisible(false)}
          >
            ×
          </button>
        </div>
      )}
      <header className="site-header">
        <div className="site-header-inner">
          <Link
            className="brand-lockup"
            to="/"
            aria-label="The Knotty Knot home"
            onClick={closeMenu}
          >
            <img
              className="header-logo"
              src={logoUrl}
              alt="The Knotty Knot — Handmade with Love."
            />
          </Link>

          <button
            className="menu-toggle focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span />
            <span />
          </button>

          <nav
            className={`primary-navigation${menuOpen ? " is-open" : ""}`}
            id="primary-navigation"
            aria-label="Main navigation"
          >
            {user?.role === "admin" ? (
              <Link to="/admin" onClick={closeMenu}>
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/" onClick={closeMenu}>
                  Home
                </Link>
                {user && (
                  <Link to="/shop" onClick={closeMenu}>
                    Shop
                  </Link>
                )}
                {user && (
                  <Link to="/bracelet-builder" onClick={closeMenu}>
                    Design a bracelet
                  </Link>
                )}
                {!isAuthLoading &&
                  (user ? (
                    <Link to="/account" onClick={closeMenu}>
                      My account
                    </Link>
                  ) : (
                    <>
                      <Link to="/login" onClick={closeMenu}>
                        Sign in
                      </Link>
                      <Link
                        className="nav-auth-button"
                        to="/register"
                        onClick={closeMenu}
                      >
                        Sign up
                      </Link>
                    </>
                  ))}
              </>
            )}
            {!isAuthLoading && user && (
              <button
                className="nav-signout"
                type="button"
                onClick={handleLogout}
              >
                Sign out
              </button>
            )}
          </nav>
          <div className="header-utilities">
            {!isAuthLoading && user && user.role !== "admin" && (
              <NotificationBell userId={user._id} />
            )}
            {logoutError && (
              <span className="header-auth-error" role="alert">
                {logoutError}
              </span>
            )}
            {user && user.role !== "admin" && (
              <>
                <Link className="utility-link" to="/shop" aria-label="Search products">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="10.8" cy="10.8" r="6.3" />
                    <path d="m15.4 15.4 4.1 4.1" />
                  </svg>
                </Link>
                <Link
                  className="utility-link utility-bag"
                  to="/cart"
                  aria-label={`Shopping bag, ${itemCount} items`}
                  title={`Shopping bag (${itemCount})`}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5.5 8.5h13l1 11h-15l1-11Z" />
                    <path d="M9 9V6.8a3 3 0 0 1 6 0V9" />
                  </svg>
                  {itemCount > 0 && <span className="utility-bag-count">{itemCount}</span>}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      {authError && (
        <p className="auth-session-message" role="status">
          {authError}
        </p>
      )}
    </>
  );
}

function SiteFooter() {
  const { user } = useAuth();
  const { logoUrl } = useBranding();
  const location = useLocation();
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getCategories(controller.signal)
      .then(setCategories)
      .catch(() => {
        if (!controller.signal.aborted) {
          setCategoriesError("Categories could not be loaded.");
        }
      });

    return () => controller.abort();
  }, []);

  if (user?.role === "admin" && location.pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand-block">
          <Link className="footer-brand" to="/" aria-label="The Knotty Knot home">
            <img src={logoUrl} alt="The Knotty Knot — Handmade with Love." />
          </Link>
          <div className="footer-copy">
            <p className="footer-brand-name">The Knotty Knot</p>
            <p>Handmade with Love.</p>
          </div>
        </div>
        <div className="footer-column">
          <p className="footer-heading">Explore</p>
          <nav className="footer-links" aria-label="Footer navigation">
            <Link to="/">Home</Link>
            {user && <Link to="/shop">Shop</Link>}
            {user && <Link to="/bracelet-builder">Design a bracelet</Link>}
            <a href="/#our-story">Our story</a>
          </nav>
        </div>
        <div className="footer-column footer-category-column">
          <p className="footer-heading">Shop categories</p>
          <nav className="footer-links footer-category-links" aria-label="Shop categories">
            {categories.map((category) => (
              <Link
                key={category._id}
                to={`/shop?category=${encodeURIComponent(category.slug)}`}
              >
                {category.name}
              </Link>
            ))}
            {categoriesError && (
              <span className="footer-category-error" role="status">
                {categoriesError}
              </span>
            )}
          </nav>
        </div>
        <p className="footer-note">Made with care, one stitch at a time.</p>
      </div>
    </footer>
  );
}

function FeaturedCollection({ products, isLoading, error }) {
  if (isLoading) {
    return (
      <p className="catalog-loading" role="status">
        Loading the handmade collection…
      </p>
    );
  }

  if (error) {
    return (
      <p className="catalog-inline-message" role="status">
        {error}
      </p>
    );
  }

  if (products.length === 0) {
    return (
      <div className="collection-empty">
        <div className="empty-flower" aria-hidden="true">✿</div>
        <h3>Our collection is taking shape</h3>
        <p>New handmade pieces will appear here as they are added to the shop.</p>
        <Link className="button button-outline" to="/shop">
          Visit the shop <span aria-hidden="true">→</span>
        </Link>
      </div>
    );
  }

  return (
    <>
      <ProductGrid products={products} />
    </>
  );
}

function HomeDrawnStitch() {
  const petalAngles = [0, 60, 120, 180, 240, 300];

  return (
    <svg
      className="home-drawn-stitch"
      viewBox="0 0 40 40"
      aria-hidden="true"
      focusable="false"
    >
      {petalAngles.map((angle, index) => (
        <path
          className="home-drawn-stitch-path"
          d="M20 22C13 18 15 11 20 8C25 11 27 18 20 22Z"
          key={angle}
          pathLength="1"
          style={{ "--stitch-delay": `${index * 75}ms` }}
          transform={`rotate(${angle} 20 20)`}
        />
      ))}
      <circle
        className="home-drawn-stitch-path"
        cx="20"
        cy="20"
        r="3"
        pathLength="1"
        style={{ "--stitch-delay": "480ms" }}
      />
    </svg>
  );
}

function HomePage() {
  const { logoUrl, carouselImages } = useBranding();
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [isHeroCarouselPaused, setIsHeroCarouselPaused] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [contactStatus, setContactStatus] = useState("");
  const [contactFieldErrors, setContactFieldErrors] = useState({});
  const fallbackStoryImage = "/uploads/products/0a650b1d-2862-4a98-a8fc-ff24fdc07b47.jpg";
  const homepageHeroSlides = carouselImages.map((src, index) => ({
    src,
    alt: `Featured handmade crochet image ${index + 1}`,
  }));
  const shopCategories = [
    {
      name: "Wearable crochet",
      description: "Soft, thoughtful pieces for everyday wear.",
      image: "/uploads/products/crochet-cardigan.jpg",
    },
    {
      name: "Handmade gifts",
      description: "Little keepsakes made to brighten someone’s day.",
      image: "/uploads/products/crochet-bird-plushie.png",
    },
    {
      name: "Crochet accessories",
      description: "Small details with plenty of personality.",
      image: "/uploads/products/crochet-mouse-keychains.png",
    },
  ];

  useEffect(() => {
    const controller = new AbortController();

    getProducts({ sort: "newest", limit: 3, page: 1 }, controller.signal)
      .then((result) => setProducts(result.products))
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(
            "The live collection is temporarily unavailable. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (isHeroCarouselPaused) {
      return undefined;
    }

    const interval = window.setInterval(() => {
      setHeroSlideIndex(
        (current) => (current + 1) % homepageHeroSlides.length,
      );
    }, 5000);

    return () => window.clearInterval(interval);
  }, [isHeroCarouselPaused, homepageHeroSlides.length]);

  useEffect(() => {
    setHeroSlideIndex(0);
  }, [homepageHeroSlides.length]);

  function showPreviousHeroSlide() {
    setHeroSlideIndex(
      (current) =>
        (current - 1 + homepageHeroSlides.length) %
        homepageHeroSlides.length,
    );
  }

  function showNextHeroSlide() {
    setHeroSlideIndex(
      (current) => (current + 1) % homepageHeroSlides.length,
    );
  }

  function updateContactField(event) {
    const { name, value } = event.target;
    setContactForm((current) => ({ ...current, [name]: value }));
    setContactFieldErrors((current) => ({ ...current, [name]: "" }));
  }

  function submitContactForm(event) {
    event.preventDefault();

    const name = contactForm.name.trim();
    const email = contactForm.email.trim();
    const message = contactForm.message.trim();
    const nextErrors = {};

    if (!name) nextErrors.name = "Your name is required.";
    if (!email) {
      nextErrors.email = "Your email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!message) nextErrors.message = "A message is required.";

    setContactFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setContactStatus("Please complete the highlighted fields.");
      return;
    }

    const subject = encodeURIComponent(`Website enquiry from ${name}`);
    const body = encodeURIComponent(
      `Name: ${name}\nEmail: ${email}\n\n${message}`,
    );
    window.location.href = `mailto:hello@theknottyknot.com?subject=${subject}&body=${body}`;
    setContactStatus("Your email app should open with this message ready to send.");
  }

  return (
    <main className="home-page">
      <section className="reference-hero">
        <div className="reference-hero-inner">
          <div className="reference-hero-copy">
            <p className="reference-kicker home-section-kicker">
              A little handmade happiness <HomeDrawnStitch />
            </p>
            <h1>
              Little joys,
              <br />
              <span>made by hand.</span>
            </h1>
            <p>
              One-of-a-kind crochet pieces, thoughtfully made to bring a little
              warmth to your everyday.
            </p>
            <div className="home-hero-actions">
              <Link className="reference-shop-button" to="/shop">
                Find your favourite <span aria-hidden="true">↗</span>
              </Link>
              <Link className="home-secondary-link" to="/bracelet-builder">
                Create a charm bracelet <span aria-hidden="true">→</span>
              </Link>
            </div>
            <p className="home-handmade-note">
              <span aria-hidden="true">✳</span> Made slowly, with a lot of love
            </p>
          </div>
          <div className="reference-hero-visual">
            <div
              className="home-hero-carousel"
              aria-label="Featured handmade crochet"
              aria-roledescription="carousel"
              onMouseEnter={() => setIsHeroCarouselPaused(true)}
              onMouseLeave={() => setIsHeroCarouselPaused(false)}
              onFocusCapture={() => setIsHeroCarouselPaused(true)}
              onBlurCapture={() => setIsHeroCarouselPaused(false)}
            >
              <div
                className="home-hero-carousel-track"
                style={{
                  transform: `translateX(calc(9% - ${heroSlideIndex * 82}% - ${heroSlideIndex * 16}px))`,
                }}
                aria-live="polite"
              >
                {homepageHeroSlides.map((slide, index) => (
                  <figure
                    className={`home-hero-carousel-slide${index === heroSlideIndex ? " is-active" : ""}`}
                    key={slide.src}
                    aria-hidden={index !== heroSlideIndex}
                  >
                    <img
                      src={slide.src}
                      alt={slide.alt}
                      loading={index === 0 ? "eager" : "lazy"}
                    />
                    {index === heroSlideIndex && (
                      <figcaption className="home-hero-carousel-caption">
                        <span>Made slowly, with love</span>
                        <strong>A little joy in every stitch</strong>
                        <small>
                          {String(index + 1).padStart(2, "0")} /{" "}
                          {String(homepageHeroSlides.length).padStart(2, "0")}
                        </small>
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
              <button
                className="home-hero-carousel-control is-previous"
                type="button"
                aria-label="Show previous featured image"
                onClick={showPreviousHeroSlide}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                className="home-hero-carousel-control is-next"
                type="button"
                aria-label="Show next featured image"
                onClick={showNextHeroSlide}
              >
                <span aria-hidden="true">›</span>
              </button>
              <div className="home-hero-carousel-dots">
                {homepageHeroSlides.map((slide, index) => (
                  <button
                    type="button"
                    key={slide.src}
                    aria-label={`Show featured image ${index + 1}`}
                    aria-current={index === heroSlideIndex ? "true" : undefined}
                    onClick={() => setHeroSlideIndex(index)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="arrivals-section">
        <div className="arrivals-heading">
          <div>
            <p className="reference-kicker home-section-kicker">
              Fresh from the crochet hook <HomeDrawnStitch />
            </p>
            <h2>Newest arrivals</h2>
          </div>
          <Link className="arrivals-view-all" to="/shop">
            View all products <span aria-hidden="true">→</span>
          </Link>
        </div>
        <FeaturedCollection
          products={products}
          isLoading={isLoading}
          error={error}
        />
      </section>

      <section className="home-category-section">
        <div className="home-section-heading">
          <div>
            <p className="reference-kicker home-section-kicker">
              Find something you love <HomeDrawnStitch />
            </p>
            <h2>Shop by category</h2>
          </div>
          <Link className="arrivals-view-all" to="/shop">
            Browse everything <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="home-category-grid">
          {shopCategories.map((category) => (
            <Link className="home-category-card" to="/shop" key={category.name}>
              <img src={category.image} alt={category.name} loading="lazy" />
              <span className="home-category-copy">
                <strong>{category.name}</strong>
                <span>{category.description}</span>
                <b>
                  Shop now <span aria-hidden="true">→</span>
                </b>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-editorial-feature is-from-left">
        <div className="home-editorial-copy">
          <p className="reference-kicker home-section-kicker">
            01 · Made with care <HomeDrawnStitch />
          </p>
          <h2>A little warmth, every day.</h2>
          <p>
            Thoughtful crochet pieces, made slowly and finished with love.
          </p>
          <Link className="home-editorial-link" to="/shop">
            Find something cozy <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="home-editorial-art">
          <img
            src="/uploads/products/crochet-cardigan.jpg"
            alt="Soft handmade crochet cardigan"
            loading="lazy"
          />
          <span>Made slowly, with love</span>
        </div>
      </section>

      <section className="home-editorial-feature is-from-right">
        <div className="home-editorial-art">
          <img
            src="/uploads/products/crochet-bird-plushie.png"
            alt="Small handmade crochet keepsake"
            loading="lazy"
          />
          <span>A little friend to keep</span>
        </div>
        <div className="home-editorial-copy">
          <p className="reference-kicker home-section-kicker">
            02 · Little keepsakes <HomeDrawnStitch />
          </p>
          <h2>A keepsake with its own little story.</h2>
          <p>
            One-of-a-kind gifts that make ordinary days feel a bit more special.
          </p>
          <Link className="home-editorial-link" to="/shop">
            Find a thoughtful gift <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>

      <section className="about-brand-card home-story-section" id="our-story">
        <img
          src={fallbackStoryImage}
          alt="Handmade crochet keepsake from The Knotty Knot"
        />
        <div>
          <p className="eyebrow home-section-kicker">
            Our story <HomeDrawnStitch />
          </p>
          <h2>Handmade with Love.</h2>
          <p>
            The Knotty Knot began with a simple love for crochet and thoughtful,
            handmade keepsakes. Every piece is made with patience, care, and a
            little imagination, so it feels special to the person receiving it.
          </p>
          {logoUrl && (
            <Link className="button button-primary" to="/shop">
              Explore the shop <span aria-hidden="true">↗</span>
            </Link>
          )}
        </div>
      </section>

      <section className="home-community-section">
        <div className="home-community-heading">
          <p className="reference-kicker home-section-kicker">
            The Knotty Knot community <HomeDrawnStitch />
          </p>
          <h2>Made for real moments.</h2>
          <p>
            From thoughtful gifts to tiny everyday joys, every piece is made to
            feel personal.
          </p>
        </div>
        <div className="home-community-grid">
          <blockquote>
            <p>
              “The stitching is so neat and the colours are even prettier in
              person.”
            </p>
            <footer>— A happy customer</footer>
          </blockquote>
          <blockquote>
            <p>
              “It felt like a gift chosen especially for me, not something
              pulled from a shelf.”
            </p>
            <footer>— A thoughtful giftee</footer>
          </blockquote>
          <blockquote>
            <p>
              “A lovely handmade detail that makes my everyday bag feel
              completely my own.”
            </p>
            <footer>— A returning customer</footer>
          </blockquote>
        </div>
      </section>

      <section className="home-custom-section">
        <div className="home-custom-copy">
          <p className="reference-kicker home-section-kicker">
            A little something personal <HomeDrawnStitch />
          </p>
          <h2>
            Your bracelet,
            <br />
            <span>your story.</span>
          </h2>
          <p>
            Pick the charms you love, arrange them just so, and create a
            keepsake that feels like yours.
          </p>
          <Link className="home-custom-button" to="/bracelet-builder">
            Make it yours <span aria-hidden="true">↗</span>
          </Link>
          <p className="home-custom-note">Choose your charms · Arrange your design · Send your request</p>
        </div>
        <div className="home-custom-art" aria-hidden="true">
          <span className="home-custom-orbit home-custom-orbit-one" />
          <span className="home-custom-orbit home-custom-orbit-two" />
          <img
            src="/api/bracelets/images/assets/reguler-bracelet-base.svg"
            alt=""
            loading="lazy"
          />
          <span className="home-custom-stamp">DESIGNED<br />BY YOU</span>
        </div>
      </section>

      <section className="home-contact-section" id="contact-us">
        <div className="home-contact-copy">
          <p className="reference-kicker home-section-kicker">
            Let’s talk <HomeDrawnStitch />
          </p>
          <h2>Contact <span>us.</span></h2>
          <p>
            Have a question, a custom idea, or just want to say hello?
            Send us a note and we’ll get back to you soon.
          </p>
          <a className="home-contact-email" href="mailto:hello@theknottyknot.com">
            hello@theknottyknot.com
          </a>
        </div>
        <form className="home-contact-form" onSubmit={submitContactForm} noValidate>
          <div className="home-contact-fields">
            <label>
              <span>Your name</span>
              <input
                name="name"
                type="text"
                maxLength={100}
                value={contactForm.name}
                onChange={updateContactField}
                required
                aria-invalid={Boolean(contactFieldErrors.name)}
                aria-describedby={contactFieldErrors.name ? "contact-name-error" : undefined}
              />
              {contactFieldErrors.name && (
                <span className="home-contact-field-error" id="contact-name-error">
                  {contactFieldErrors.name}
                </span>
              )}
            </label>
            <label>
              <span>Email address</span>
              <input
                name="email"
                type="email"
                maxLength={254}
                value={contactForm.email}
                onChange={updateContactField}
                required
                aria-invalid={Boolean(contactFieldErrors.email)}
                aria-describedby={contactFieldErrors.email ? "contact-email-error" : undefined}
              />
              {contactFieldErrors.email && (
                <span className="home-contact-field-error" id="contact-email-error">
                  {contactFieldErrors.email}
                </span>
              )}
            </label>
          </div>
          <label>
            <span>Message</span>
            <textarea
              name="message"
              rows={5}
              maxLength={2000}
              value={contactForm.message}
              onChange={updateContactField}
              required
              aria-invalid={Boolean(contactFieldErrors.message)}
              aria-describedby={contactFieldErrors.message ? "contact-message-error" : undefined}
            />
            {contactFieldErrors.message && (
              <span className="home-contact-field-error" id="contact-message-error">
                {contactFieldErrors.message}
              </span>
            )}
          </label>
          <button className="home-contact-button" type="submit">
            Send mail <span aria-hidden="true">↗</span>
          </button>
          {contactStatus && (
            <p
              className={`home-contact-status${Object.keys(contactFieldErrors).length > 0 ? " is-error" : ""}`}
              role={Object.keys(contactFieldErrors).length > 0 ? "alert" : "status"}
            >
              {contactStatus}
            </p>
          )}
        </form>
      </section>
    </main>
  );
}

function NotFoundPage() {
  return (
    <main className="not-found-page">
      <p className="eyebrow">A little knot in the path</p>
      <h1>We can’t find that page.</h1>
      <Link className="button button-primary" to="/">
        Back to home <span aria-hidden="true">→</span>
      </Link>
    </main>
  );
}

function EntryPage() {
  const { isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="auth-page" role="status">
        Checking your sign-in…
      </main>
    );
  }

  return <HomePage />;
}

function AnimatedRoutes() {
  const location = useLocation();
  const stageRef = useRef(null);
  const { isLoading: isAuthLoading } = useAuth();

  useEffect(() => {
    const main = stageRef.current?.querySelector("main");
    if (!main) {
      return undefined;
    }

    const sections = Array.from(main.children);
    sections.forEach((section, index) => {
      section.classList.add("scroll-reveal");
      section.style.setProperty("--reveal-order", index);
    });

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      sections.forEach((section) => section.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -36px 0px", threshold: 0.06 },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [isAuthLoading, location.pathname]);

  return (
    <div
      className="route-stage"
      key={location.pathname}
      ref={stageRef}
    >
      <Routes location={location}>
        <Route path="/" element={<EntryPage />} />
        <Route
          path="/shop"
          element={
            <RequireAuth>
              <ShopPage />
            </RequireAuth>
          }
        />
        <Route
          path="/products/:id"
          element={
            <RequireAuth>
              <ProductDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/cart"
          element={
            <RequireAuth>
              <CartPage />
            </RequireAuth>
          }
        />
        <Route
          path="/checkout"
          element={
            <RequireAuth>
              <CheckoutPage />
            </RequireAuth>
          }
        />
        <Route
          path="/order-success"
          element={
            <RequireAuth>
              <OrderSuccessPage />
            </RequireAuth>
          }
        />
        <Route
          path="/bracelet-builder"
          element={
            <RequireAuth>
              <BraceletBuilderPage />
            </RequireAuth>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/account"
          element={
            <RequireAuth>
              <AccountPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <RequireAdmin>
                <AdminDashboardPage />
              </RequireAdmin>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/categories"
          element={
            <RequireAuth>
              <RequireAdmin>
                <AdminCategoriesPage />
              </RequireAdmin>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/logo"
          element={
            <RequireAuth>
              <RequireAdmin>
                <AdminLogoSettingsPage />
              </RequireAdmin>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/carousel"
          element={
            <RequireAuth>
              <RequireAdmin>
                <AdminCarouselSettingsPage />
              </RequireAdmin>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/bracelets"
          element={
            <RequireAuth>
              <RequireAdmin>
                <AdminBraceletBuilderPage />
              </RequireAdmin>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/orders"
          element={
            <RequireAuth>
              <RequireAdmin>
                <AdminOrdersPage />
              </RequireAdmin>
            </RequireAuth>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <BrandingProvider>
        <AuthProvider>
          <CartProvider>
            <div className="site-shell min-h-screen">
              <SiteHeader />
              <AnimatedRoutes />
              <SiteFooter />
            </div>
          </CartProvider>
        </AuthProvider>
      </BrandingProvider>
    </BrowserRouter>
  );
}
