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
const CompanyUsersController = () => import('#controllers/admin/company_users_controller')

router.get('/', () => ({ name: 'proyecto-usa-esp-api', status: 'ok' }))
router.get('/health', () => ({ status: 'ok' }))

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
  })
  .prefix('/company')
  .as('company')
  .use([middleware.auth(), middleware.role({ roles: ['company_admin'] }), middleware.tenant()])
