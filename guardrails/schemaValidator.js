/**
 * Lightweight JSON Schema validator.
 *
 * Supported keywords:
 *   type, required, properties, additionalProperties (boolean),
 *   items, enum, minLength, maxLength, minimum, maximum
 *
 * Returns an array of human-readable error strings.
 * An empty array means the data is valid.
 */

function jsType(value) {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value // string | number | boolean | object
}

export function validateSchema(data, schema, path = '') {
  const label = path || 'root'
  const errors = []

  // ── type ────────────────────────────────────────────────────────────────────
  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type]
    const actual = jsType(data)
    // JSON Schema uses "integer" as a sub-type of "number"
    const match = allowed.some(t =>
      t === actual || (t === 'integer' && actual === 'number' && Number.isInteger(data))
    )
    if (!match) {
      errors.push(`${label}: expected ${allowed.join(' | ')} but got ${actual}`)
      // If the type is wrong we can't meaningfully validate children
      return errors
    }
  }

  // ── enum ────────────────────────────────────────────────────────────────────
  if (schema.enum !== undefined) {
    const match = schema.enum.some(v => JSON.stringify(v) === JSON.stringify(data))
    if (!match) {
      errors.push(`${label}: must be one of [${schema.enum.map(v => JSON.stringify(v)).join(', ')}]`)
    }
  }

  // ── string constraints ───────────────────────────────────────────────────────
  if (typeof data === 'string') {
    if (schema.minLength !== undefined && data.length < schema.minLength) {
      errors.push(`${label}: string length ${data.length} is less than minLength ${schema.minLength}`)
    }
    if (schema.maxLength !== undefined && data.length > schema.maxLength) {
      errors.push(`${label}: string length ${data.length} exceeds maxLength ${schema.maxLength}`)
    }
  }

  // ── number constraints ───────────────────────────────────────────────────────
  if (typeof data === 'number') {
    if (schema.minimum !== undefined && data < schema.minimum) {
      errors.push(`${label}: ${data} is less than minimum ${schema.minimum}`)
    }
    if (schema.maximum !== undefined && data > schema.maximum) {
      errors.push(`${label}: ${data} exceeds maximum ${schema.maximum}`)
    }
    if (schema.exclusiveMinimum !== undefined && data <= schema.exclusiveMinimum) {
      errors.push(`${label}: ${data} must be greater than exclusiveMinimum ${schema.exclusiveMinimum}`)
    }
    if (schema.exclusiveMaximum !== undefined && data >= schema.exclusiveMaximum) {
      errors.push(`${label}: ${data} must be less than exclusiveMaximum ${schema.exclusiveMaximum}`)
    }
  }

  // ── array constraints ────────────────────────────────────────────────────────
  if (Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push(`${label}: array has ${data.length} items, minimum is ${schema.minItems}`)
    }
    if (schema.maxItems !== undefined && data.length > schema.maxItems) {
      errors.push(`${label}: array has ${data.length} items, maximum is ${schema.maxItems}`)
    }
    if (schema.items !== undefined) {
      data.forEach((item, i) => {
        errors.push(...validateSchema(item, schema.items, `${label}[${i}]`))
      })
    }
  }

  // ── object constraints ───────────────────────────────────────────────────────
  if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
    // required
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (!(key in data)) {
          errors.push(`${label}: missing required property "${key}"`)
        }
      }
    }

    // properties
    if (schema.properties && typeof schema.properties === 'object') {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (key in data) {
          errors.push(...validateSchema(data[key], propSchema, label === 'root' ? key : `${label}.${key}`))
        }
      }
    }

    // additionalProperties: false
    if (schema.additionalProperties === false && schema.properties) {
      const allowed = new Set(Object.keys(schema.properties))
      for (const key of Object.keys(data)) {
        if (!allowed.has(key)) {
          errors.push(`${label}: unexpected additional property "${key}"`)
        }
      }
    }
  }

  return errors
}
