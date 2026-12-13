/*
|--------------------------------------------------------------------------
| Rutas de la API
|--------------------------------------------------------------------------
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'

const AuthController = () => import('#controllers/auth_controller')
const CompanyController = () => import('#controllers/company_controller')
const CompaniesController = () => import('#controllers/admin/companies_controller')
const LogosController = () => import('#controllers/logos_controller')
const DocumentTextsController = () => import('#controllers/document_texts_controller')
const AdminDocumentTextsController = () =>
  import('#controllers/admin/company_document_texts_controller')
const CompanyUsersController = () => import('#controllers/admin/company_users_controller')

router.get('/', () => ({ name: 'proyecto-usa-esp-api', status: 'ok' }))
router.get('/health', () => ({ status: 'ok' }))

// Logo público de una empresa (cabeceras seguras, ver LogosController)
router.get('/companies/:id/logo', [LogosController, 'show']).where('id', router.matchers.number())

// Autenticación
router
  .group(() => {
    router.post('login', [AuthController, 'login'])
    router
      .group(() => {
        router.post('logout', [AuthController, 'logout'])
        router.get('me', [AuthController, 'me'])
      })
      .use(middleware.auth())
  })
  .prefix('/auth')

// Superadmin: empresas y sus administradores
router
  .group(() => {
    router.resource('companies', CompaniesController).apiOnly()
    router.post('companies/:id/logo', [LogosController, 'store'])
    router.delete('companies/:id/logo', [LogosController, 'destroy'])
    router.get('companies/:id/document-texts', [AdminDocumentTextsController, 'index'])
    router.put('companies/:id/document-texts', [AdminDocumentTextsController, 'update'])
    router
      .resource('companies.users', CompanyUsersController)
      .apiOnly()
      .params({ companies: 'companyId' })
  })
  .prefix('/admin')
  .as('admin')
  .use([middleware.auth(), middleware.role({ roles: ['superadmin'] })])

// Panel de empresa (company_admin), siempre filtrado por su company_id
router
  .group(() => {
    router.get('/', [CompanyController, 'show'])
    router.get('/document-texts', [DocumentTextsController, 'index'])
    router.put('/document-texts', [DocumentTextsController, 'update'])
  })
  .prefix('/company')
  .as('company')
  .use([middleware.auth(), middleware.role({ roles: ['company_admin'] }), middleware.tenant()])
