
import React from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

function App() {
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
    <a href="#login" className="login-link">تسجيل الدخول</a>
    <a href="#signup" className="signup-link">إنشاء حساب</a>
  </div>
</nav>
      
      <section className="hero">
        <img
          src="/storm-logo.jpg"
          alt="شعار شبكة عالم العاصفة"
          className="hero-logo"
        />
        <p className="tag">مرحباً بك في عالم العاصفة</p>
        <h1>نحن لا نتبع المستقبل،<br />نحن نصنع العاصفة.</h1>
        <p className="description">
          منصة اجتماعية وعلمية تفاعلية تجمع محبي العلوم
          والتكنولوجيا والإبداع في عالم رقمي واحد.
        </p>
        <a href="#vision" className="start">اكتشف عالمنا</a>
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

      <footer>
        © 2026 Storm World — شبكة عالم العاصفة
      </footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
