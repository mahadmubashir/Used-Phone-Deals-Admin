"use client";

import * as React from "react";

/**
 * Google's own "Sign in with Google" button (Google Identity Services).
 *
 * Google renders the button and runs the pop-up; we get back an ID token (the
 * `credential`) and hand it to the API, which checks it with Google. Renders
 * nothing when NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set. The Client ID must list
 * this site's origin under "Authorised JavaScript origins" in Google Cloud.
 */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

interface GoogleIdentity {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: { credential?: string }) => void;
        ux_mode?: "popup" | "redirect";
      }): void;
      renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

let loading: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new Error("Google sign-in could not load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export const googleSignInEnabled = Boolean(CLIENT_ID);

export function GoogleButton({
  onCredential,
  text = "continue_with",
}: {
  onCredential: (idToken: string) => void;
  text?: "signin_with" | "signup_with" | "continue_with";
}) {
  const container = React.useRef<HTMLDivElement>(null);
  const callback = React.useRef(onCredential);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    callback.current = onCredential;
  }, [onCredential]);

  React.useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        const el = container.current;
        if (cancelled || !el || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          ux_mode: "popup",
          callback: (response) => {
            if (response.credential) callback.current(response.credential);
          },
        });
        window.google.accounts.id.renderButton(el, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          logo_alignment: "center",
          width: Math.min(400, el.offsetWidth || 320),
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [text]);

  if (!CLIENT_ID) return null;
  return (
    <div>
      <div ref={container} className="flex min-h-11 w-full justify-center" />
      {failed && (
        <p className="mt-2 text-center text-xs text-fg-subtle">
          Google sign-in could not load. Check your connection or use your email and password.
        </p>
      )}
    </div>
  );
}
