// editor/src/pages/TaxonomySection.jsx

import { useId, useState } from 'react';
import { useParams } from 'react-router-dom';
import Button from '@/components/Button';
import ConfirmDialog from '@/components/ConfirmDialog';
import { ReferenceField } from '@/components/fields/ReferenceField';
import { Field } from '@/components/fields/Field';
import { SelectInput } from '@/components/fields/SelectInput';
import { inputClass } from '@/components/fields/styles';
import { ChevronDown, ChevronRight } from '@/components/icons';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { useTerms } from '@/hooks/useTerms';
import { withTermsBelow } from '@/utils/terms';

/** TaxonomySection - the terms of one taxonomy, such as all topics. */
export default function TaxonomySection() {
  const { name } = useParams();
  // Keyed, so that nothing typed for one taxonomy ends up in another.
  return <Terms key={name} name={name} />;
}

function Terms({ name }) {
  const { taxonomy, terms, loading, error, add, change, merge, remove } = useTerms(name);
  const [openId, setOpenId] = useState(null);
  const [filter, setFilter] = useState('');
  const query = filter.trim().toLowerCase();
  const shown = query ? terms.filter((term) => term.path.toLowerCase().includes(query)) : terms;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto [--gutter:3.75rem]">
      <Breadcrumb items={[{ label: taxonomy?.label || 'Taxonomy' }]} />
      <div className="shrink-0 border-b border-line px-(--gutter) pb-5 pt-1">
        <h1 className="text-[32px] font-medium leading-10">{taxonomy?.label || '\u00a0'}</h1>
        <p className="mt-1.5 text-ink-muted">
          {taxonomy?.description} Changes here are live right away.
        </p>
      </div>
      <div className="flex max-w-215 flex-col gap-7.5 px-(--gutter) py-7.5">
        {error && (
          <p role="alert" className="text-danger-ink">
            {error}
          </p>
        )}
        {loading && <p className="text-ink-muted">Loading...</p>}
        {taxonomy?.canAdd && <NewTerm taxonomy={taxonomy} terms={terms} onAdd={add} />}
        {taxonomy && terms.length === 0 && (
          <p className="text-ink-muted">There are no {taxonomy.label.toLowerCase()} yet.</p>
        )}
        {terms.length > 0 && (
          <div className="flex flex-col gap-3.75">
            {terms.length > 10 && (
              <input
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                aria-label={`Search ${taxonomy.label.toLowerCase()}`}
                placeholder="Search"
                className={inputClass()}
              />
            )}
            <ul className="border-t border-line">
              {shown.map((term) => (
                <TermRow
                  key={term.id}
                  term={term}
                  terms={terms}
                  taxonomy={taxonomy}
                  showPath={!!query}
                  open={term.id === openId}
                  onToggle={() => setOpenId(term.id === openId ? null : term.id)}
                  onChange={change}
                  onMerge={merge}
                  onRemove={remove}
                />
              ))}
            </ul>
            {!shown.length && <p className="text-ink-muted">Nothing found.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Chooses the term above. `except`: ids that can't be, as they are below it. */
function ParentSelect({ id, terms, except = [], value, onChange }) {
  return (
    <SelectInput id={id} value={value || ''} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">None (top level)</option>
      {terms
        .filter((term) => !except.includes(term.id))
        .map((term) => (
          <option key={term.id} value={term.id}>
            {term.path}
          </option>
        ))}
    </SelectInput>
  );
}

function NewTerm({ taxonomy, terms, onAdd }) {
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const id = useId();

  async function handleSubmit(event) {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onAdd({ name, parentId });
      setName(''); // The parent stays, for adding several below it.
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-start gap-3.75">
      <div className="min-w-50 flex-1">
        <Field schema={{ label: `New ${taxonomy.singular.toLowerCase()}` }} htmlFor={`${id}-name`} error={error}>
          <input
            id={`${id}-name`}
            value={name}
            maxLength={100}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            className={inputClass(error)}
          />
        </Field>
      </div>
      {taxonomy.hierarchical && terms.length > 0 && (
        <div className="min-w-50 flex-1">
          <Field schema={{ label: 'Below' }} htmlFor={`${id}-parent`}>
            <ParentSelect id={`${id}-parent`} terms={terms} value={parentId} onChange={setParentId} />
          </Field>
        </div>
      )}
      <Button type="submit" disabled={!name.trim() || saving} className="mt-6.25 h-10 px-5">
        Add
      </Button>
    </form>
  );
}

const usesText = (n) => (n === 0 ? 'Not used' : `Used ${n === 1 ? 'once' : `${n.toLocaleString('en-US')} times`}`);

function TermRow({ term, terms, taxonomy, showPath, open, onToggle, ...actions }) {
  const label = (
    <>
      <span className="min-w-0 flex-1 truncate font-medium">{showPath ? term.path : term.name}</span>
      <span className="shrink-0 text-ink-muted">{usesText(term.uses)}</span>
    </>
  );
  const row = 'flex min-h-11 w-full items-center gap-3 text-left';

  return (
    <li className="border-b border-line" style={{ paddingLeft: showPath ? 0 : term.depth * 20 }}>
      {taxonomy.canChange ? (
        <button type="button" onClick={onToggle} aria-expanded={open} className={`${row} hover:bg-panel`}>
          {label}
          <span className="flex size-5 shrink-0 items-center justify-center text-ink-muted" aria-hidden="true">
            {open ? <ChevronDown className="h-2 w-3" /> : <ChevronRight className="h-3 w-2" />}
          </span>
        </button>
      ) : (
        <div className={row}>{label}</div>
      )}
      {open && <TermForm term={term} terms={terms} taxonomy={taxonomy} onClose={onToggle} {...actions} />}
    </li>
  );
}

/** For taxonomies of offices. They show wherever the office is named with its details. */
const CONTACT_FIELDS = [
  { name: 'location', label: 'Location', description: 'The building, and the room if there is one.' },
  { name: 'email', label: 'Email' },
  { name: 'phone', label: 'Phone' },
];

function TermForm({ term, terms, taxonomy, onClose, onChange, onMerge, onRemove }) {
  const [draft, setDraft] = useState({
    name: term.name,
    parentId: term.parent_id,
    description: term.description,
    ...(taxonomy.linked && { pageId: term.page_id }),
    ...(taxonomy.contact && {
      url: term.url,
      location: term.location,
      email: term.email,
      phone: term.phone,
    }),
  });
  const [into, setInto] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const set = (changes) => setDraft((prev) => ({ ...prev, ...changes }));
  const other = terms.find(({ id: otherId }) => otherId === into);

  async function attempt(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function handleRemove() {
    if (window.confirm(`Delete "${term.name}"?`)) attempt(() => onRemove(term.id));
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        attempt(() => onChange(term.id, draft));
      }}
      className="flex flex-col gap-5 pb-6 pt-2.5"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field schema={{ label: 'Name' }} htmlFor={`${id}-name`}>
          <input
            id={`${id}-name`}
            value={draft.name}
            maxLength={100}
            onChange={(e) => set({ name: e.target.value })}
            className={inputClass()}
          />
        </Field>
        {taxonomy.hierarchical && (
          <Field schema={{ label: 'Below' }} htmlFor={`${id}-parent`}>
            <ParentSelect
              id={`${id}-parent`}
              terms={terms}
              except={withTermsBelow(term.id, terms)}
              value={draft.parentId}
              onChange={(parentId) => set({ parentId })}
            />
          </Field>
        )}
      </div>
      <Field
        schema={{ label: 'Description', description: 'For editors: when to use it.' }}
        htmlFor={`${id}-description`}
      >
        <input
          id={`${id}-description`}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
          className={inputClass()}
        />
      </Field>
      {taxonomy.linked && (
        <div className={`grid gap-5 ${taxonomy.contact ? 'sm:grid-cols-2' : ''}`}>
          <ReferenceField
            name="pageId"
            schema={{
              to: 'page',
              label: taxonomy.contact ? 'Links to a page here' : 'Links to',
              description: 'The page that its name leads to on the site.',
              placeholder: 'None',
            }}
            value={draft.pageId || ''}
            onChange={(pageId) => set({ pageId: pageId || null })}
          />
          {taxonomy.contact && (
            <Field
              schema={{
                label: 'Or to another address',
                description: 'Only used without a page here.',
              }}
              htmlFor={`${id}-url`}
            >
              <input
                id={`${id}-url`}
                value={draft.url}
                maxLength={300}
                onChange={(e) => set({ url: e.target.value })}
                className={inputClass()}
              />
            </Field>
          )}
        </div>
      )}
      {taxonomy.contact && (
        <div className="grid gap-5 sm:grid-cols-2">
          {CONTACT_FIELDS.map(({ name, ...schema }) => (
            <Field key={name} schema={schema} htmlFor={`${id}-${name}`}>
              <input
                id={`${id}-${name}`}
                value={draft[name]}
                maxLength={300}
                onChange={(e) => set({ [name]: e.target.value })}
                className={inputClass()}
              />
            </Field>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-danger-ink">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2.5">
        <Button type="submit" disabled={busy || !draft.name.trim()}>
          Save
        </Button>
        <Button variant="secondary" onClick={handleRemove} disabled={busy}>
          Delete
        </Button>
        {terms.length > 1 && (
          <div className="ml-auto flex items-center gap-2.5">
            <label htmlFor={`${id}-into`} className="shrink-0">
              Merge into
            </label>
            <div className="w-55">
              <SelectInput id={`${id}-into`} value={into} onChange={(e) => setInto(e.target.value)}>
                <option value="">Choose...</option>
                {terms
                  .filter(({ id: otherId }) => otherId !== term.id)
                  .map(({ id: otherId, path }) => (
                    <option key={otherId} value={otherId}>
                      {path}
                    </option>
                  ))}
              </SelectInput>
            </div>
            <Button variant="secondary" disabled={!into || busy} onClick={() => setAsking(true)}>
              Merge
            </Button>
          </div>
        )}
      </div>
      {asking && other && (
        <ConfirmDialog
          title={`Merge "${term.name}" into "${other.name}"?`}
          confirmLabel="Merge"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            attempt(() => onMerge(term.id, into));
          }}
        >
          <p>
            Everything with "{term.name}" gets "{other.name}" instead, on the live site too, and "
            {term.name}" is gone. This can't be undone.
          </p>
        </ConfirmDialog>
      )}
    </form>
  );
}
