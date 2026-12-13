import type { PublicBookingContext } from "@schedule-app/api";
import type { MessageKey } from "@schedule-app/i18n";
import { buildInstagramUrl, buildMapsUrl } from "../utils/publicProfileLinks";

type Workspace = PublicBookingContext["workspace"];
type Translate = (key: MessageKey) => string;

/** Short "about" text plus address (maps) and Instagram links under the name. */
export function PublicProfileHeader({
  t,
  workspace,
}: {
  readonly t: Translate;
  readonly workspace: Workspace;
}) {
  const instagramUrl = workspace.instagram
    ? buildInstagramUrl(workspace.instagram)
    : null;
  if (!workspace.about && !workspace.address && !instagramUrl) return null;
  return (
    <div className="profile-details">
      {workspace.about ? (
        <p className="profile-about">{workspace.about}</p>
      ) : null}
      {workspace.address || instagramUrl ? (
        <ul className="profile-links">
          {workspace.address ? (
            <li>
              <a
                aria-label={`${workspace.address}. ${t("booking.openInMaps")}`}
                href={buildMapsUrl(workspace.address)}
                rel="noopener noreferrer"
                target="_blank"
              >
                {workspace.address}
              </a>
            </li>
          ) : null}
          {instagramUrl && workspace.instagram ? (
            <li>
              <a
                aria-label={t("booking.openInstagram")}
                href={instagramUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                @{workspace.instagram}
              </a>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

export function PublicCancellationPolicy({
  t,
  workspace,
}: {
  readonly t: Translate;
  readonly workspace: Workspace;
}) {
  if (!workspace.cancellationPolicy) return null;
  return (
    <section className="cancellation-policy">
      <h2>{t("booking.cancellationPolicy")}</h2>
      <p>{workspace.cancellationPolicy}</p>
    </section>
  );
}
