import { type ReactNode, useState } from "react";
import { Link } from "react-router-dom";
import type { Person, Data } from "./api";
import "./member.css";

type Review = Data["reviews"][number];

function Stars({ value }: { value: number }) {
  return (
    <span className="member-stars" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((n) => (
        <i
          key={n}
          className="ph ph-star"
          style={
            {
              "--portion": Math.max(0, Math.min(1, value - n)) * 100 + "%",
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}

function ReviewQuote({
  review,
  showScore,
}: {
  review: Review;
  showScore: boolean;
}) {
  const text = review.body?.trim();
  return (
    <div className="member-quote">
      {text && <i className="ph ph-quotes" aria-hidden="true" />}
      <div>
        {(showScore || !text) && <small>{review.stars} von 5 Sternen</small>}
        {text && <q>{text}</q>}
      </div>
    </div>
  );
}

type Props = {
  person: Person;
  avatar?: string;
  count: number;
  reviews: Review[];
  share: () => void;
  message: ReactNode;
  actions: ReactNode;
  children: ReactNode;
};

export function MemberProfile({
  person,
  avatar,
  count,
  reviews,
  share,
  message,
  actions,
  children,
}: Props) {
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const total = reviews.length;
  const average = total
    ? reviews.reduce((sum, r) => sum + r.stars, 0) / total
    : 0;
  const score = total ? average.toFixed(1) : "–";
  const featured = reviews.find((r) => r.body?.trim()) ?? reviews[0];
  return (
    <div className="member-layout">
      <div className="member-card member-identity">
        <img
          className="member-photo"
          width="136"
          height="136"
          alt=""
          src={
            avatar && avatar !== failedAvatar ? avatar : "/member-avatar.png"
          }
          onError={() => setFailedAvatar(avatar)}
        />
        <h1>{person.name}</h1>
        {person.town && (
          <p className="member-town">
            <i className="ph ph-map-pin" aria-hidden="true" />
            {person.town}
          </p>
        )}
        <dl>
          <div>
            <dt>{count === 1 ? "Angebot" : "Angebote"}</dt>
            <dd>{count}</dd>
          </div>
          <div>
            <dt>{person.total === 1 ? "Abschluss" : "Abschlüsse"}</dt>
            <dd>{person.total}</dd>
          </div>
          <div>
            <dt>Bewertung</dt>
            <dd>{score}</dd>
          </div>
        </dl>
        <button type="button" className="action" onClick={share}>
          <i className="ph ph-share-fat" aria-hidden="true" />
          Profil teilen
        </button>
        {message}
        <div className="member-actions">{actions}</div>
        {(person.bio || person.interests) && (
          <div className="member-about">
            {person.bio && <p>{person.bio}</p>}
            {person.interests && (
              <p>
                <b>Interessen</b>
                {person.interests}
              </p>
            )}
          </div>
        )}
      </div>
      <div className="member-content">
        <div className="member-card member-reviews">
          <div className="member-heading">
            <h2>Bewertungen</h2>
            {total > 0 && (
              <div className="member-score">
                <strong title={score + " von 5 Sternen"}>{score}</strong>
                <div>
                  <Stars value={average} />
                  <small>
                    {total} {total === 1 ? "Bewertung" : "Bewertungen"}
                  </small>
                </div>
              </div>
            )}
          </div>
          {featured ? (
            <ReviewQuote review={featured} showScore={total > 1} />
          ) : (
            <p className="member-no-reviews">Noch keine Bewertungen.</p>
          )}
          {total > 1 && (
            <details>
              <summary>
                {total - 1} weitere {total === 2 ? "Bewertung" : "Bewertungen"}
              </summary>
              {reviews
                .filter((r) => r.key !== featured.key)
                .map((r) => (
                  <ReviewQuote key={r.key} review={r} showScore />
                ))}
            </details>
          )}
        </div>
        {count > 0 ? (
          <div className="member-card member-offers">
            <h2>Verfügbare Angebote</h2>
            {children}
          </div>
        ) : (
          <div className="member-card member-empty">
            <img src="/empty-box.png" alt="" width="175" height="139" />
            <div>
              <h2>Aktuell keine Angebote</h2>
              <p>
                {person.name} hat gerade keine Artikel zum Tauschen oder
                Verschenken eingestellt.
              </p>
              <Link to="/" className="action">
                Angebote entdecken{" "}
                <i className="ph ph-arrow-right" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
