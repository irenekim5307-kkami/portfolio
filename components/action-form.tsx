"use client";

import { useRouter } from "next/navigation";
import {
  createContext, useContext, useRef, useState, useSyncExternalStore, useTransition, type FormEvent, type ReactNode,
} from "react";
import { acceptedImageTypes, maxUploadBytes, type ActionResult, type PortfolioAction } from "@/lib/portfolio";

const FeedbackContext = createContext<(message: string) => void>(() => {});
// Keep the submit controls disabled until the client handler is available.
const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function ActionFeedback({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState("");
  return (
    <FeedbackContext.Provider value={setNotice}>
      {children}
      {notice && (
        <div className="toast">
          <span role="status">{notice}</span>
          <button type="button" aria-label="알림 닫기" onClick={() => setNotice("")}>×</button>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function FormResult({ result }: { result: ActionResult }) {
  return (
    <div className="form-result" data-ok={result.ok} role={result.ok ? "status" : "alert"}>
      {result.message}
      {!result.ok && result.loginRequired && (
        <> <a href="/admin/login" target="_blank" rel="noopener">다시 로그인</a></>
      )}
    </div>
  );
}

interface FormProps {
  action: PortfolioAction;
  children?: ReactNode;
  label: string;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
  newEntry?: boolean;
  announceSuccess?: boolean;
}

export function ActionForm({
  action, children, label, variant = "primary", className, newEntry = false, announceSuccess = false,
}: FormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const hydrated = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot);
  const inFlight = useRef(false);
  const draftId = useRef<string | null>(null);
  const announce = useContext(FeedbackContext);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;

    const form = event.currentTarget;
    const values = new FormData(form);
    const image = values.get("image");
    if (image instanceof File) {
      if (!image.name) {
        values.delete("image");
      } else if (image.size === 0) {
        setResult({ ok: false, message: "빈 사진 파일이에요. 다른 사진을 선택해 주세요." });
        return;
      } else if (image.size > maxUploadBytes) {
        setResult({ ok: false, message: "사진은 3MB까지 올릴 수 있어요." });
        return;
      } else if (image.type && image.type !== "application/octet-stream" && !acceptedImageTypes.includes(image.type)) {
        setResult({ ok: false, message: "JPG, PNG, WebP 사진만 올릴 수 있어요." });
        return;
      }
    }

    if (newEntry) {
      draftId.current ??= crypto.randomUUID();
      values.set("id", draftId.current);
    }
    inFlight.current = true;
    setResult(null);
    startTransition(async () => {
      try {
        const next = await action(values);
        if (next.ok && next.redirectTo) {
          router.replace(next.redirectTo);
          return;
        }
        if (next.ok) {
          if (newEntry) {
            draftId.current = null;
            form.reset();
          }
          const imageInput = form.elements.namedItem("image");
          if (imageInput instanceof HTMLInputElement) imageInput.value = "";
          if (announceSuccess) announce(next.message);
        }
        setResult(next);
      } catch {
        setResult({ ok: false, message: "요청을 완료하지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요." });
      } finally {
        inFlight.current = false;
      }
    });
  }

  return (
    <form method="post" className={className} onSubmit={submit} aria-busy={pending}>
      <fieldset disabled={pending} className="form-fields">
        {children}
        <button className={`button button-${variant}`} type="submit" disabled={!hydrated}>
          {pending ? "처리 중…" : label}
        </button>
      </fieldset>
      {result && (!result.ok || !announceSuccess) && <FormResult result={result} />}
    </form>
  );
}
