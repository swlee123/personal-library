'use server'

import { redirect } from 'next/navigation'
import type { ProjectText } from './projects'
import * as projects from './server/projects'
import { endSession } from './server/session'
import * as writings from './server/writings'

export async function signOut() {
  await endSession()
  redirect('/')
}

export async function newWriting() {
  redirect(`/write/${await writings.createWriting()}`)
}

export async function saveWriting(id: string, title: string, body: string) {
  await writings.saveWriting(id, title, body)
}

export async function publishWriting(id: string) {
  return writings.publishWriting(id)
}

export async function unpublishWriting(id: string) {
  await writings.unpublishWriting(id)
}

export async function deleteWriting(id: string) {
  await writings.deleteWriting(id)
  redirect('/')
}

export async function newProject() {
  redirect(`/projects/${await projects.createProject()}`)
}

export async function saveProject(id: string, text: ProjectText) {
  await projects.saveProject(id, text)
}

export async function shareProject(id: string) {
  return projects.shareProject(id)
}

export async function stopSharingProject(id: string) {
  await projects.stopSharingProject(id)
}

export async function deleteProject(id: string) {
  await projects.deleteProject(id)
  redirect('/projects')
}
