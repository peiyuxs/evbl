"use client";

import { useId, useState } from "react";
import type { PolicySchema } from "@/lib/policySchema";

const policyFields = [
  ["doc_type", "Document type"],
  ["title", "Title"],
  ["status", "Status"],
  ["last_action_date", "Last action date"],
  ["effective_date", "Effective date"],
  ["enacted_date", "Enacted date"],
] as const;

const jurisdictionFields = [
  ["level", "Level"],
  ["state", "State"],
  ["county", "County"],
  ["municipality", "Municipality"],
] as const;

const identifierFields = [
  ["official_num", "Official number"],
  ["bill_num", "Bill number"],
  ["regulation_num", "Regulation number"],
] as const;

const sourceFields = [
  ["source_name", "Source name"],
  ["source_type", "Source type"],
  ["source_url", "Source URL"],
] as const;

const inputClassName =
  "w-full rounded-lg border border-gray-500 bg-white px-3 py-2 text-base text-gray-800 md:text-sm";

type PolicyTextField = (typeof policyFields)[number][0];

type PolicyEditorProps = {
  policy: PolicySchema;
  onCancel: () => void;
  onSave: (policy: PolicySchema) => void;
};

export function PolicyEditor({ policy, onCancel, onSave }: PolicyEditorProps) {
  const summaryHelpId = useId();
  const [draft, setDraft] = useState<PolicySchema>(() => ({
    ...policy,
    jurisdiction: { ...policy.jurisdiction },
    identifiers: { ...policy.identifiers },
    source: { ...policy.source },
    data: policy.data ? { ...policy.data } : policy.data,
  }));

  function updateTextField(
    field: PolicyTextField,
    value: string,
  ) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  return (
    <form
      className="space-y-5 rounded-xl border border-lightest-green bg-gray-50 p-4 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <div>
        <h3 className="font-semibold text-darkest-green">Edit Policy</h3>
        <p className="mt-1 text-xs text-gray-600">
          Changes are held in this page only and are not saved to the backend.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {policyFields.map(([field, label]) => (
          <label key={field} className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">
              {label}
            </span>
            <input
              type="text"
              value={draft[field]}
              onChange={(event) => updateTextField(field, event.target.value)}
              className={inputClassName}
            />
          </label>
        ))}
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">
          Policy summary
        </span>
        <span className="mb-1 block text-sm text-gray-700" id={summaryHelpId}>
          Use plain language to explain what the policy does and who it affects.
        </span>
        <textarea
          aria-describedby={summaryHelpId}
          rows={4}
          value={draft.description}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              description: event.target.value,
            }))
          }
          className={inputClassName}
        />
      </label>

      <fieldset className="rounded-lg border border-lightest-green bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-darkest-green">
          Jurisdiction
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {jurisdictionFields.map(([field, label]) => (
            <label key={field} className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                {label}
              </span>
              <input
                type="text"
                value={draft.jurisdiction[field]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    jurisdiction: {
                      ...current.jurisdiction,
                      [field]: event.target.value,
                    },
                  }))
                }
                className={inputClassName}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="rounded-lg border border-lightest-green bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-darkest-green">
          Identifiers
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {identifierFields.map(([field, label]) => (
            <label key={field} className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                {label}
              </span>
              <input
                type="text"
                value={draft.identifiers[field]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    identifiers: {
                      ...current.identifiers,
                      [field]: event.target.value,
                    },
                  }))
                }
                className={inputClassName}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="rounded-lg border border-lightest-green bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-darkest-green">
          Source
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {sourceFields.map(([field, label]) => (
            <label key={field} className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                {label}
              </span>
              <input
                type="text"
                value={draft.source[field]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    source: { ...current.source, [field]: event.target.value },
                  }))
                }
                className={inputClassName}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="rounded-lg border border-lightest-green bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-darkest-green">
          Policy data
        </legend>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={Boolean(draft.data)}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                data: event.target.checked
                  ? current.data ?? { text: null, mime: "" }
                  : null,
              }))
            }
          />
          Include attached policy data
        </label>
        {draft.data && (
          <div className="mt-4 grid gap-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                Data text
              </span>
              <textarea
                rows={5}
                value={draft.data.text ?? ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    data: current.data
                      ? { ...current.data, text: event.target.value }
                      : current.data,
                  }))
                }
                className={inputClassName}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                MIME type
              </span>
              <input
                type="text"
                value={draft.data.mime}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    data: current.data
                      ? { ...current.data, mime: event.target.value }
                      : current.data,
                  }))
                }
                className={inputClassName}
              />
            </label>
          </div>
        )}
      </fieldset>

      <div className="flex justify-end gap-2">
        <button className="button-light" onClick={onCancel} type="button">
          Cancel
        </button>
        <button className="button-dark" type="submit">
          Save policy
        </button>
      </div>
    </form>
  );
}
