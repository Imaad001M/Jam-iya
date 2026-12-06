"use client";

// The payday reminder as it would look as a text message (SMS) and on
// WhatsApp. A preview only: nothing is sent in the demo.
import { smsSize, smsSizeLine } from "@/lib/messages";
import { useT } from "@/lib/lang";

export function MessagePreview({ text }: { text: string }) {
  const { t } = useT();
  const size = smsSize(text);
  return (
    <details className="workings">
      <summary>{t("See it as a message")}</summary>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">{t("Preview only. Nothing is sent in this demo.")}</p>
        <div className="msg-previews">
          <figure className="msg-preview" data-kind="sms">
            <figcaption>{t("Text message")}</figcaption>
            <div className="msg-screen">
              <p className="msg-from">{t("Jam'iya")}</p>
              <p className="msg-bubble">{text}</p>
            </div>
            <p className="text-sm text-muted">{t(smsSizeLine(size))}</p>
          </figure>
          <figure className="msg-preview" data-kind="whatsapp">
            <figcaption>{t("WhatsApp")}</figcaption>
            <div className="msg-screen">
              <p className="msg-from">{t("Jam'iya")}</p>
              <p className="msg-bubble">{text}</p>
            </div>
            <p className="text-sm text-muted">{t("No length limit")}</p>
          </figure>
        </div>
      </div>
    </details>
  );
}
