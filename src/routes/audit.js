import Joi from 'joi'
import { getPageLinks } from '../common/helpers/pagination.js'
import { getEvents } from '../events/get.js'
import { getSummary } from '../events/summary.js'
import { searchEvents, ALLOWED_FIELDS, CUSTOM_FIELD_PATTERN } from '../events/search.js'
import { getDownloadStream } from '../events/download.js'

const MAX_PAGE_SIZE = 100
const DEFAULT_PAGE_SIZE = 20
const MAX_FIELD_LENGTH = 120
const MAX_VALUE_LENGTH = 500
const MAX_CONDITIONS = 20

const paginationSchema = {
  page: Joi.number().integer().min(1).default(1).description('The page number for pagination'),
  pageSize: Joi.number()
    .integer()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE)
    .description('The number of items per page for pagination')
}

const conditionItemSchema = Joi.object({
  field: Joi.string()
    .max(MAX_FIELD_LENGTH)
    .custom((value, helpers) => {
      if (!ALLOWED_FIELDS.has(value) && !CUSTOM_FIELD_PATTERN.test(value)) {
        return helpers.error('any.invalid')
      }
      return value
    })
    .required(),
  operator: Joi.string().valid('eq', 'ne', 'lt', 'gt', 'contains', 'notContains').required(),
  value: Joi.string().min(1).max(MAX_VALUE_LENGTH).required()
})

const api = [
  {
    method: 'GET',
    path: '/audit',
    options: {
      description: 'Get all audit events',
      tags: ['api', 'audit'],
      plugins: {
        apiAudit: { action: 'read' }
      },
      validate: {
        query: {
          ...paginationSchema
        }
      }
    },
    handler: async (request, h) => {
      const { page, pageSize } = request.query

      const { events } = await getEvents({ page, pageSize })

      return h.response({
        data: { events },
        links: getPageLinks(request, page, pageSize),
        meta: {
          page,
          pageSize
        }
      })
    }
  },
  {
    method: 'GET',
    path: '/audit/summary',
    options: {
      description: 'Get audit event summary',
      tags: ['api', 'audit'],
      plugins: {
        apiAudit: { action: 'read', entity: 'audit-summary' }
      }
    },
    handler: async (_request, h) => {
      const summary = await getSummary()
      return h.response({ data: { summary } })
    }
  },
  {
    method: 'GET',
    path: '/audit/search',
    options: {
      description: 'Search audit events',
      tags: ['api', 'audit'],
      plugins: {
        apiAudit: { action: 'search' }
      },
      validate: {
        query: {
          conditions: Joi.array()
            .items(conditionItemSchema)
            .max(MAX_CONDITIONS)
            .custom((conditions, helpers) => {
              const entitySubFields = [
                'audit.entities.entity',
                'audit.entities.action',
                'audit.entities.entityid'
              ]
              for (const subField of entitySubFields) {
                const count = conditions.filter((c) => c.field === subField).length
                if (count > 1) {
                  return helpers.error('any.invalid')
                }
              }
              return conditions
            })
            .optional(),
          ...paginationSchema
        }
      }
    },
    handler: async (request, h) => {
      const { page, pageSize, conditions = [] } = request.query

      const { events, total } = await searchEvents({ conditions, page, pageSize })

      return h.response({
        data: { events },
        links: getPageLinks(request, page, pageSize),
        meta: { page, pageSize, total }
      })
    }
  },
  {
    method: 'GET',
    path: '/audit/download',
    options: {
      description: 'Download all matching audit events as CSV',
      tags: ['api', 'audit'],
      plugins: {
        apiAudit: { action: 'download' }
      },
      validate: {
        query: {
          conditions: Joi.array().items(conditionItemSchema).max(MAX_CONDITIONS).optional()
        }
      }
    },
    handler: (request, h) => {
      const { conditions = [] } = request.query
      const stream = getDownloadStream(conditions)
      return h
        .response(stream)
        .type('text/csv')
        .header('Content-Disposition', 'attachment; filename="audit-events.csv"')
    }
  }
]

export { api as audit }
