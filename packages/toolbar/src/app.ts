import options from 'virtual:astro-spec/toolbar-options'
import type { ActionSpec } from '@astro-spec/core'
import { defineToolbarApp } from 'astro/toolbar'
import { describeResponse } from './describe-response'
import {
  type Field,
  type FieldValues,
  fieldsFromSchema,
  toFormData,
  toJsonInput,
} from './form-fields'
import { SPECS_PATH } from './specs-path'

const styles = `
  .astro-spec { display: grid; gap: 12px; max-height: 70vh; overflow: auto; }
  .astro-spec h2 { margin: 0; font-size: 1.1em; }
  .astro-spec form { display: grid; gap: 10px; }
  .astro-spec label { display: grid; gap: 4px; }
  .astro-spec .checkbox { display: flex; gap: 8px; align-items: center; }
  .astro-spec input, .astro-spec select, .astro-spec textarea, .astro-spec button {
    font: inherit; color: inherit; background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.35); border-radius: 6px; padding: 6px 8px;
  }
  .astro-spec textarea { min-height: 6em; font-family: ui-monospace, monospace; }
  .astro-spec button { justify-self: start; cursor: pointer; min-height: 32px; }
  .astro-spec [aria-invalid='true'] { border-color: #ff8a8a; }
  .astro-spec .meta { margin: 0; opacity: 0.8; }
  .astro-spec pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .astro-spec .error-text { color: #ff8a8a; }
`

const element = <T extends HTMLElement = HTMLElement>(
  tag: string,
  properties: Record<string, unknown> = {},
  children: (Node | string)[] = [],
) => {
  const node = Object.assign(document.createElement(tag) as T, properties)
  node.append(...children)
  return node
}

const actionUrl = (name: string) =>
  `${options.base.replace(/\/$/, '')}/_actions/${name}${options.trailingSlash === 'always' ? '/' : ''}`

const fieldControl = (field: Field, id: string): HTMLElement => {
  const required = field.required
  switch (field.kind) {
    case 'text':
      return field.options
        ? element<HTMLSelectElement>(
            'select',
            { id, name: field.name, required },
            [...(required ? [] : ['']), ...field.options].map((option) =>
              element<HTMLOptionElement>('option', { value: option }, [option]),
            ),
          )
        : element<HTMLInputElement>('input', { id, name: field.name, type: 'text', required })
    case 'number':
      return element<HTMLInputElement>('input', {
        id,
        name: field.name,
        type: 'number',
        step: field.integer ? '1' : 'any',
        required,
      })
    case 'boolean':
      return element<HTMLInputElement>('input', { id, name: field.name, type: 'checkbox' })
    case 'json':
      return element<HTMLTextAreaElement>('textarea', {
        id,
        name: field.name,
        required,
        spellcheck: false,
      })
  }
}

const fieldRow = (field: Field, control: HTMLElement) => {
  const text = `${field.name || 'Input'} ${field.kind === 'json' ? '(JSON)' : ''}`.trim()
  return field.kind === 'boolean'
    ? element('label', { className: 'checkbox' }, [control, text])
    : element('label', {}, [text, control])
}

// The controls are kept instead of looked up by name: `form.elements.namedItem('')` is always
// null, and the field for a whole non-object input is named ''.
const readValues = (controls: { field: Field; control: HTMLElement }[]): FieldValues =>
  Object.fromEntries(
    controls.map(({ field, control }) => {
      const input = control as HTMLInputElement
      return [field.name, field.kind === 'boolean' ? input.checked : input.value]
    }),
  )

const renderAction = (spec: ActionSpec, container: HTMLElement, status: HTMLElement) => {
  const fields = fieldsFromSchema(spec.input)
  const controls = fields.map((field, index) => ({
    field,
    control: fieldControl(field, `astro-spec-field-${index}`),
  }))
  const form = element<HTMLFormElement>(
    'form',
    { noValidate: true },
    controls.map(({ field, control }) => fieldRow(field, control)),
  )
  const submit = element<HTMLButtonElement>('button', { type: 'submit' }, ['Run action'])
  form.append(submit)

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    for (const control of form.querySelectorAll('[aria-invalid]')) {
      control.removeAttribute('aria-invalid')
    }
    const values = readValues(controls)
    const body = (() => {
      try {
        return spec.accept === 'form'
          ? toFormData(fields, values)
          : JSON.stringify(toJsonInput(fields, values) ?? null)
      } catch {
        return undefined
      }
    })()
    if (body === undefined) {
      const jsonControl = form.querySelector('textarea')
      jsonControl?.setAttribute('aria-invalid', 'true')
      jsonControl?.focus()
      status.replaceChildren(element('p', { className: 'error-text' }, ['The JSON is not valid.']))
      return
    }
    submit.setAttribute('aria-busy', 'true')
    status.replaceChildren(element('p', {}, ['Running…']))
    try {
      const response = await fetch(actionUrl(spec.name), {
        method: 'POST',
        headers: spec.accept === 'form' ? {} : { 'Content-Type': 'application/json' },
        body,
      })
      const result = describeResponse(
        response.status,
        response.headers.get('Content-Type'),
        await response.text(),
      )
      status.replaceChildren(
        element('p', { className: result.ok ? '' : 'error-text' }, [result.heading]),
        element('pre', {}, [result.text]),
      )
    } catch (error) {
      status.replaceChildren(
        element('p', { className: 'error-text' }, [`Request failed: ${String(error)}`]),
      )
    } finally {
      submit.removeAttribute('aria-busy')
    }
  })

  const details = [spec.summary, spec.description].filter(Boolean).join(' — ')
  container.replaceChildren(
    ...(details ? [element('p', { className: 'meta' }, [details])] : []),
    element('p', { className: 'meta' }, [
      `POST ${actionUrl(spec.name)} · ${spec.accept === 'form' ? 'form data' : 'JSON'}`,
    ]),
    form,
  )
}

export default defineToolbarApp({
  async init(canvas) {
    const root = element('div', { className: 'astro-spec' })
    const toolbarWindow = document.createElement('astro-dev-toolbar-window')
    toolbarWindow.append(root)
    canvas.append(element('style', {}, [styles]), toolbarWindow)
    root.append(element('h2', {}, ['Actions']))

    const response = await fetch(`${options.base.replace(/\/$/, '')}${SPECS_PATH}`)
    const { actions } = (await response.json()) as { actions: ActionSpec[] }
    if (actions.length === 0) {
      root.append(element('p', {}, ['No actions found in src/actions.']))
      return
    }

    const select = element<HTMLSelectElement>(
      'select',
      { id: 'astro-spec-action' },
      actions.map((spec) =>
        element<HTMLOptionElement>('option', { value: spec.name }, [spec.name]),
      ),
    )
    const container = element('div')
    // Rendered empty first, so screen readers announce each later result.
    const status = element('div', { role: 'status' })
    root.append(
      element('label', {}, ['Action', select]),
      container,
      element('section', { ariaLabel: 'Result' }, [status]),
    )
    const show = () => {
      const spec = actions.find(({ name }) => name === select.value)
      if (spec) renderAction(spec, container, status)
      status.replaceChildren()
    }
    select.addEventListener('change', show)
    show()
  },
})
