import { createRouter, createWebHistory } from 'vue-router'
import WithPermissionPage from '../views/WithPermissionPage.vue'
import WithoutPermissionPage from '../views/WithoutPermissionPage.vue'

const routes = [
  {
    path: '/',
    redirect: '/dengan-izin'
  },
  {
    path: '/dengan-izin',
    name: 'WithPermission',
    component: WithPermissionPage
  },
  {
    path: '/tanpa-izin',
    name: 'WithoutPermission',
    component: WithoutPermissionPage
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
