import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function AccountPage() {
  const { user, updateProfile } = useAuth();
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(user.name);
  const [profileMobile, setProfileMobile] = useState(user.mobile || "");
  const [profileEmail, setProfileEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");

  async function saveProfile(event) {
    event.preventDefault();
    setProfileError("");
    setProfileNotice("");
    setIsSavingProfile(true);
    try {
      const updatedUser = await updateProfile({
        name: profileName,
        mobile: profileMobile,
        email: profileEmail,
        ...(profileEmail.trim().toLowerCase() !== user.email
          ? { currentPassword }
          : {}),
      });
      setProfileName(updatedUser.name);
      setProfileMobile(updatedUser.mobile);
      setProfileEmail(updatedUser.email);
      setCurrentPassword("");
      setIsEditingProfile(false);
      setProfileNotice("Your profile details have been updated.");
    } catch (requestError) {
      setProfileError(
        requestError.response?.data?.message ||
          "Your profile details could not be updated. Please try again.",
      );
    } finally {
      setIsSavingProfile(false);
    }
  }

  function cancelProfileEdit() {
    setProfileName(user.name);
    setProfileMobile(user.mobile || "");
    setProfileEmail(user.email);
    setCurrentPassword("");
    setProfileError("");
    setIsEditingProfile(false);
  }

  return (
    <main className="auth-page">
      <section className="account-card">
        <p className="auth-kicker">Your Knotty Knot account</p>
        <h1>Hello, {user.name}</h1>
        <section className="account-profile" aria-labelledby="account-profile-title">
          <div className="account-section-heading">
            <div>
              <p className="auth-kicker">Your details</p>
              <h2 id="account-profile-title">Profile</h2>
            </div>
            {!isEditingProfile && (
              <button
                className="button button-outline"
                type="button"
                onClick={() => {
                  setProfileName(user.name);
                  setProfileMobile(user.mobile || "");
                  setProfileEmail(user.email);
                  setCurrentPassword("");
                  setProfileError("");
                  setIsEditingProfile(true);
                }}
              >
                Edit profile
              </button>
            )}
          </div>
          {profileError && <p className="auth-error" role="alert">{profileError}</p>}
          {profileNotice && <p className="admin-notice" role="status">{profileNotice}</p>}
          {isEditingProfile ? (
            <form className="account-profile-form" onSubmit={saveProfile}>
              <label htmlFor="account-profile-name">Name</label>
              <input
                id="account-profile-name"
                autoComplete="name"
                minLength={2}
                maxLength={100}
                required
                value={profileName}
                onChange={(event) => setProfileName(event.target.value)}
              />
              <label htmlFor="account-profile-email">Email address</label>
              <input
                id="account-profile-email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={profileEmail}
                onChange={(event) => setProfileEmail(event.target.value)}
              />
              {profileEmail.trim().toLowerCase() !== user.email && (
                <>
                  <label htmlFor="account-profile-current-password">
                    Current password
                  </label>
                  <input
                    id="account-profile-current-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    maxLength={72}
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                  />
                  <p className="auth-field-hint">
                    Confirm your password to change the sign-in email.
                  </p>
                </>
              )}
              <label htmlFor="account-profile-mobile">Mobile number</label>
              <input
                id="account-profile-mobile"
                type="tel"
                autoComplete="tel"
                maxLength={20}
                value={profileMobile}
                onChange={(event) => setProfileMobile(event.target.value)}
              />
              <div className="account-profile-actions">
                <button
                  className="button button-primary"
                  type="submit"
                  disabled={isSavingProfile}
                >
                  {isSavingProfile ? "Saving…" : "Save changes"}
                </button>
                <button
                  className="button button-outline"
                  type="button"
                  disabled={isSavingProfile}
                  onClick={cancelProfileEdit}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <dl className="account-details">
              <div>
                <dt>Email address</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>Mobile number</dt>
                <dd>{user.mobile || "Not added yet"}</dd>
              </div>
            </dl>
          )}
        </section>
        <section className="account-orders-shortcut" aria-labelledby="account-orders-title">
          <div>
            <p className="auth-kicker">Your purchases</p>
            <h2 id="account-orders-title">My orders</h2>
            <p>Track delivery, check payment status, and find your receipts.</p>
          </div>
          <Link className="button button-outline" to="/my-orders">
            View orders
          </Link>
        </section>
        <section className="account-shop-invitation" aria-labelledby="account-shop-title">
          <span className="account-shop-mark" aria-hidden="true">✿</span>
          <div>
            <p className="auth-kicker">Take a look around</p>
            <h2 id="account-shop-title">Find a little handmade joy.</h2>
            <p>
              Explore crochet keepsakes and accessories, thoughtfully made with love.
            </p>
            <Link className="button button-primary" to="/shop">
              Explore the shop <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>
      </section>
    </main>
  );
}
