
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { supabase } from "./supabase";
import "./style.css";

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProfile(currentUser) {
      if (!currentUser) {
        if (active) setProfile(null);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .single();

      if (!active) return;

      if (error) {
        console.error("Profile loading error:", error.message);
        setProfile(null);
      } else {
        setProfile(data);
      }
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error("Session loading error:", error.message);
        return;
      }

      if (!active) return;

      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      loadProfile(currentUser);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;

      if (active) {
        setUser(currentUser);
        loadProfile(currentUser);

        if (currentUser) {
          setIsLoginOpen(false);
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  function usernameEmail(value) {
    return `${value.trim().toLowerCase()}@users.stormworld.invalid`;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    const cleanUsername = username.trim().toLowerCase();

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(cleanUsername)) {
      setMessage(
        "اسم المستخدم يجب أن يكون من 3 إلى 20 حرفاً أو رقماً أو _"
      );
      return;
    }

    if (password.length < 8) {
      setMessage("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: usernameEmail(cleanUsername),
        password,
      });

      if (error) throw error;

      setMessage("");
      setPassword("");
      setUsername("");
      setIsLoginOpen(false);
    } catch (error) {
      setMessage(
        error.message === "Invalid login credentials"
          ? "اسم المستخدم أو كلمة المرور غير صحيحة."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
    } else {
      setUser(null);
      setProfile(null);
      setMessage("تم تسجيل الخروج.");
    }
  }

  const displayedUsername =
    profile?.username ||
    user?.user_metadata?.username ||
    "عضو العاصفة";

  return (
    <main>
      <nav className="navbar">
        <h2 className="brand">
          <img
            src="/storm-logo.jpg"
            alt="Storm World"
            className="logo"
          />
          STORM WORLD
        </h2>

        <div className="nav-links">
          <a href="/">الرئيسية</a>
          <a href="#community">المجتمع</a>
          <a href="#science">العلوم</a>
          <a href="#innovation">الابتكار</a>
        </div>

        <div className="nav-actions">
          {user ? (
            <button onClick={handleLogout}>
              تسجيل الخروج
            </button>
          ) : (
            <button
              type="button"
              className="login-link"
              onClick={() => {
                setMessage("");
                setIsLoginOpen(true);
              }}
            >
              تسجيل الدخول
            </button>
          )}
        </div>
      </nav>

      {isLoginOpen && !user && (
        <div
          className="auth-modal-backdrop"
          onClick={() => setIsLoginOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0, 0, 0, 0.75)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "20px",
          }}
        >
          <section
            className="auth-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "420px",
              position: "relative",
              margin: "auto",
            }}
          >
            <button
              type="button"
              onClick={() => setIsLoginOpen(false)}
              aria-label="إغلاق نافذة تسجيل الدخول"
              style={{
                position: "absolute",
                top: "12px",
                left: "12px",
                minWidth: "36px",
                minHeight: "36px",
                fontSize: "20px",
              }}
            >
              ×
            </button>

            <h2 id="login-title">
              تسجيل الدخول إلى Storm World
            </h2>

            <form onSubmit={handleSubmit}>
              <label htmlFor="username">
                اسم المستخدم
              </label>

              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="أدخل اسم المستخدم"
                minLength={3}
                maxLength={20}
                autoComplete="username"
                required
              />

              <label htmlFor="password">
                كلمة المرور
              </label>

              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="أدخل كلمة المرور"
                minLength={8}
                autoComplete="current-password"
                required
              />

              <button type="submit" disabled={loading}>
                {loading
                  ? "يرجى الانتظار..."
                  : "دخول إلى عالم العاصفة"}
              </button>
            </form>

            {message && (
              <p className="auth-message">{message}</p>
            )}

            <p className="auth-note">
              لا نعرض البريد الإلكتروني في واجهة الحساب.
            </p>
          </section>
        </div>
      )}

      <section className="hero">
        <img
          src="/storm-logo.jpg"
          alt="شعار شبكة عالم العاصفة"
          className="hero-logo"
        />

        <p className="tag">مرحباً بك في عالم العاصفة</p>

        <h1>
          نحن لا نتبع المستقبل،
          <br />
          نحن نصنع العاصفة.
        </h1>

        <p className="description">
          منصة اجتماعية وعلمية تفاعلية تجمع محبي العلوم
          والتكنولوجيا والإبداع في عالم رقمي واحد.
        </p>

        <a href="#vision" className="start">
          اكتشف عالمنا
        </a>
      </section>

      <section id="vision" className="vision">
        <h2>رؤيتنا</h2>

        <p>
          بناء مجتمع رقمي يتشارك فيه الأعضاء المعرفة،
          ويكتشفون العلوم، ويتعاونون لصناعة أفكار المستقبل.
        </p>
      </section>

      <section className="features">
        <article>
          <span>🔬</span>
          <h3>العالم العلمي</h3>
          <p>اكتشف الفيزياء والعلوم والتكنولوجيا.</p>
        </article>

        <article>
          <span>🌐</span>
          <h3>المجتمع</h3>
          <p>تواصل وتبادل الأفكار مع محبي المعرفة.</p>
        </article>

        <article>
          <span>🚀</span>
          <h3>الابتكار</h3>
          <p>نحوّل الأفكار إلى مشاريع وإبداعات.</p>
        </article>
      </section>

      {user && (
        <section id="login" className="auth-section">
          <div className="auth-card">
            <h2>مرحباً بك في Storm World</h2>

            <p>
              تم تسجيل الدخول باسم:{" "}
              <strong>{displayedUsername}</strong>
            </p>

            {profile ? (
              <div className="profile-info">
                <p>
                  اسم المستخدم:{" "}
                  <strong>{profile.username}</strong>
                </p>

                <p>
                  الاسم الظاهر:{" "}
                  <strong>
                    {profile.display_name || profile.username}
                  </strong>
                </p>

                <p>
                  النبذة التعريفية:{" "}
                  {profile.bio || "لم يضف العضو نبذة بعد."}
                </p>
              </div>
            ) : (
              <p>جارٍ تحميل ملفك الشخصي أو التحقق منه.</p>
            )}

            <button onClick={handleLogout}>
              تسجيل الخروج
            </button>
          </div>
        </section>
      )}

      <footer>
        © 2027 Storm World — شبكة عالم العاصفة
      </footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
