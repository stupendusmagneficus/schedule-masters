import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { useState } from "react";

import type { ServiceCatalogController } from "../features/services/useServiceCatalog";
import { ServiceCatalogModal } from "./ServiceCatalogModal";
import { SettingsRow } from "./SettingsList";

type ServiceCatalogRowProps = {
  readonly controller: ServiceCatalogController;
  readonly editable: boolean;
  readonly locale: SupportedLocale;
  readonly t: (key: MessageKey) => string;
  readonly workspaceBookingIntervalMinutes?: number;
};

/** The "Services · N ›" row of the profile; opens the service catalog. */
export function ServiceCatalogRow({
  controller,
  editable,
  locale,
  t,
  workspaceBookingIntervalMinutes,
}: ServiceCatalogRowProps) {
  const [visible, setVisible] = useState(false);
  const serviceCountText = controller.isLoading
    ? "—"
    : String(controller.activeServices.length);

  return (
    <>
      <SettingsRow
        icon="format-list-bulleted"
        label={t("mobile.services")}
        onPress={() => setVisible(true)}
        value={serviceCountText}
      />
      <ServiceCatalogModal
        controller={controller}
        editable={editable}
        locale={locale}
        onClose={() => setVisible(false)}
        t={t}
        visible={visible}
        workspaceBookingIntervalMinutes={workspaceBookingIntervalMinutes}
      />
    </>
  );
}
