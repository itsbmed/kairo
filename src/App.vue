<script setup>
import { computed, ref, watch } from 'vue'
import { LayoutDashboard, Inbox, CircleCheck, Layers3, Plus, Search, SlidersHorizontal, ArrowUpRight, MoreHorizontal, Check, X, Menu, BriefcaseBusiness, Clock3, Sparkles, Trash2, Download, Upload, ListChecks } from 'lucide-vue-next'

const seed = [
 {id:1,title:'Update the homepage hero section',description:'Client shared new copy and wants a cleaner first impression. Check the mobile spacing too.',agency:'Northstar Studio',client:'Aperture',status:'In progress',priority:'High',date:'2026-12-12',tag:'Website'},
 {id:2,title:'Fix the contact form confirmation',description:'The success message isn’t showing after submitting the form.',agency:'Northstar Studio',client:'Maison Sol',status:'Inbox',priority:'High',date:'2026-12-13',tag:'Bug fix'},
 {id:3,title:'Add the new product photography',description:'Replace the current visuals with the final images from the shared folder.',agency:'Studio Forma',client:'Onda',status:'In progress',priority:'Medium',date:'2026-12-15',tag:'Content'},
 {id:4,title:'Review feedback on the about page',description:'Go through the notes and make a list of the requested changes.',agency:'Studio Forma',client:'Aperture',status:'Inbox',priority:'Medium',date:'',tag:'Feedback'},
 {id:5,title:'Adjust navigation on mobile',description:'Make the menu easier to use on smaller screens.',agency:'Northstar Studio',client:'Maison Sol',status:'Done',priority:'Low',date:'',tag:'Website'},
]
const saved = localStorage.getItem('kairo-tasks-v1')
let initial = seed
try { if (saved) initial = JSON.parse(saved) } catch { /* use examples */ }
const tasks = ref(initial)
watch(tasks, value => localStorage.setItem('kairo-tasks-v1', JSON.stringify(value)), {deep:true})
const view = ref('Overview'), query = ref(''), filter = ref('All'), showModal = ref(false), editing = ref(null), mobileMenu = ref(false)
const blank = () => ({title:'',description:'',agency:'',client:'',status:'Inbox',priority:'Medium',date:'',tag:''})
const form = ref(blank())
const newStep = ref('')
const importInput = ref(null)
const storageMessage = ref('')
const today = new Date().toLocaleDateString('en-CA')
const overdue = computed(() => tasks.value.filter(t => t.status !== 'Done' && t.date && t.date < today).length)
const dueSoon = computed(() => tasks.value.filter(t => t.status !== 'Done' && t.date && t.date >= today).sort((a,b) => a.date.localeCompare(b.date)).slice(0, 3))
function addStep() { const text = newStep.value.trim(); if (!text) return; if (!form.value.steps) form.value.steps = []; form.value.steps.push({ id: Date.now(), text, done: false }); newStep.value = '' }
function exportData() { const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), tasks: tasks.value }, null, 2)], {type:'application/json'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download=`kairo-backup-${today}.json`; a.click(); URL.revokeObjectURL(url); storageMessage.value='Backup downloaded.' }
async function importData(event) { const file=event.target.files?.[0]; if (!file) return; try { const data=JSON.parse(await file.text()); if (!Array.isArray(data.tasks) || !data.tasks.every(t => t && typeof t.title === 'string' && typeof t.client === 'string' && typeof t.agency === 'string' && ['Inbox','In progress','Waiting','Done'].includes(t.status))) throw new Error('Invalid backup'); if (confirm(`Replace your current ${tasks.value.length} requests with ${data.tasks.length} requests from this backup?`)) { tasks.value=data.tasks.map(t => ({...t,id:t.id || crypto.randomUUID()})); storageMessage.value='Backup restored.' } } catch { storageMessage.value='Could not read this backup. Please choose a Kairo backup file.' } event.target.value='' }

const nav = [{name:'Overview',icon:LayoutDashboard},{name:'Inbox',icon:Inbox},{name:'In progress',icon:Clock3},{name:'Waiting',icon:Clock3},{name:'Completed',icon:CircleCheck}]
const active = computed(() => tasks.value.filter(t=>t.status !== 'Done').length)
const done = computed(() => tasks.value.filter(t=>t.status === 'Done').length)
const clients = computed(() => new Set(tasks.value.map(t=>t.client.trim().toLowerCase()).filter(Boolean)).size)
const agencies = computed(() => [...new Set(tasks.value.map(t=>t.agency).filter(Boolean))])
const shown = computed(() => tasks.value.filter(t => {
 const matchView = view.value === 'Overview' || (view.value === 'Completed' ? t.status === 'Done' : t.status === view.value) || (view.value.startsWith('agency:') && t.agency === view.value.slice(7))
 const matchFilter = filter.value === 'All' || t.status === filter.value
 const q = query.value.toLowerCase().trim()
 return matchView && matchFilter && (!q || [t.title,t.description,t.client,t.agency,t.tag].some(x => (x || '').toLowerCase().includes(q)))
}))
const greeting = computed(() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening' })
const dateLabel = d => { if (!d) return 'No due date'; return new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}) }
function openNew(){ editing.value=null; newStep.value=''; form.value=blank(); showModal.value=true }
function openEdit(t){ editing.value=t.id; newStep.value=''; form.value={...t,steps:(t.steps || []).map(step => ({...step}))}; showModal.value=true }
function save(){ if(!form.value.title.trim() || !form.value.client.trim() || !form.value.agency.trim()) return; if(editing.value) { const i=tasks.value.findIndex(t=>t.id===editing.value); tasks.value[i]={...form.value} } else tasks.value.unshift({...form.value,id:Date.now()}); showModal.value=false }
function toggle(t){ t.status = t.status === 'Done' ? 'Inbox' : 'Done' }
function remove(){ if(confirm('Delete this request?')) { tasks.value=tasks.value.filter(t=>t.id!==editing.value); showModal.value=false } }
function choose(v){ view.value=v; filter.value='All'; mobileMenu.value=false }
</script>

<template>
<div class="app-shell">
  <aside class="sidebar" :class="{open:mobileMenu}">
    <div class="brand"><div class="brand-mark"><span></span><span></span><span></span></div><div><strong>kairo</strong><small>WORKSPACE</small></div></div>
    <div class="workspace"><div class="workspace-icon">K</div><div><strong>My workspace</strong><small>Personal space</small></div><MoreHorizontal :size="18" /></div>
    <div class="nav-label">WORKSPACE <span>✦</span></div>
    <nav><button v-for="item in nav" :key="item.name" :class="{selected:view===item.name}" @click="choose(item.name)"><component :is="item.icon" :size="18"/><span>{{item.name}}</span><em v-if="item.name==='Inbox'">{{tasks.filter(t=>t.status==='Inbox').length}}</em></button></nav>
    <div class="nav-label agencies-label">YOUR AGENCIES <span>{{agencies.length}}</span></div>
    <nav class="agency-nav"><button v-for="(agency,i) in agencies" :key="agency" :class="{selected:view==='agency:'+agency}" @click="choose('agency:'+agency)"><span class="agency-dot" :class="'dot-'+i%4"></span><span>{{agency}}</span></button><p v-if="!agencies.length" class="no-agencies">Agencies appear when you add a request.</p></nav>
    <div class="sidebar-bottom"><div class="data-tools"><p class="storage-notice">Saved only in this browser. Export a backup to keep your work safe.</p><p>YOUR DATA <span>ON THIS BROWSER</span></p><button @click="exportData"><Download :size="15"/> Export backup</button><button @click="importInput.click()"><Upload :size="15"/> Restore backup</button><input ref="importInput" type="file" accept="application/json,.json" hidden @change="importData"><small v-if="storageMessage" role="status">{{storageMessage}}</small></div><div class="sidebar-note"><Sparkles :size="16"/><p>A little more clarity,<br><strong>every single day.</strong></p></div><div class="profile"><div class="avatar">Y</div><div><strong>Your workspace</strong><small>Made for your flow</small></div><MoreHorizontal :size="19"/></div></div>
  </aside>
  <main>
    <header class="topbar"><button class="mobile-toggle icon-button" @click="mobileMenu=!mobileMenu" aria-label="Toggle navigation"><Menu :size="20"/></button><div class="breadcrumb">Workspace <span>/</span> <strong>{{view.startsWith('agency:') ? view.slice(7) : view}}</strong></div><div class="top-actions"><span class="today">{{new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}}</span><div class="avatar small-avatar">Y</div></div></header>
    <div class="content">
      <div class="welcome"><div><div class="eyebrow"><span></span> YOUR WORK, IN FLOW</div><h1>{{view === 'Overview' ? greeting + '.' : view.startsWith('agency:') ? view.slice(7) : view + '.'}}</h1><p>{{view === 'Overview' ? 'A little clarity for everything on your plate.' : 'All the details, right where you need them.'}}</p></div><button class="primary" @click="openNew"><Plus :size="18"/> New request</button></div>
      <div class="stats"><div class="stat"><div class="stat-icon lavender"><Layers3 :size="19"/></div><div><span>Open requests</span><strong>{{active}}</strong></div><small>TO KEEP MOVING</small></div><div class="stat"><div class="stat-icon peach"><Clock3 :size="19"/></div><div><span>In progress</span><strong>{{tasks.filter(t=>t.status==='In progress').length}}</strong></div><small>IN THE WORKS</small></div><div class="stat"><div class="stat-icon mint"><CircleCheck :size="19"/></div><div><span>Completed</span><strong>{{done}}</strong></div><small>NICE WORK</small></div><div class="stat"><div class="stat-icon blue"><BriefcaseBusiness :size="19"/></div><div><span>Clients</span><strong>{{clients}}</strong></div><small>ACROSS AGENCIES</small></div></div>
      <div v-if="view === 'Overview'" class="focus-panel"><div class="focus-copy"><div class="eyebrow">A LITTLE DIRECTION</div><h2>{{ overdue ? `${overdue} request${overdue === 1 ? '' : 's'} need attention` : 'Make room for good work.' }}</h2><p>{{ overdue ? 'Some due dates have passed. Open a request to update it or mark it complete.' : active ? 'Pick up where you left off. Your next steps are right here.' : 'Your workspace is clear. Capture the next request when it arrives.' }}</p></div><div class="focus-list"><span>COMING UP</span><button v-for="t in dueSoon" :key="t.id" @click="openEdit(t)"><strong>{{t.title}}</strong><small>{{dateLabel(t.date)}}</small></button><p v-if="!dueSoon.length">No upcoming due dates. You’re all caught up.</p></div></div><div class="section-heading"><div><div class="eyebrow muted">THE WORKSPACE</div><h2>Requests <span>{{shown.length}}</span></h2><p>All the little things, taken care of.</p></div><div class="view-chip"><span></span> YOUR SPACE</div></div>
      <div class="board"><div class="board-toolbar"><div class="tabs"><button v-for="f in ['All','Inbox','In progress','Waiting','Done']" :key="f" :class="{active:filter===f}" @click="filter=f">{{f}}</button></div><div class="search"><Search :size="16"/><input v-model="query" placeholder="Search requests..." aria-label="Search requests"></div></div>
        <div class="table-head"><span>REQUEST</span><span>CLIENT / AGENCY</span><span>STATUS</span><span>PRIORITY</span><span>DUE DATE</span><span></span></div>
        <div v-if="!shown.length" class="empty"><div class="empty-icon"><Sparkles :size="22"/></div><h3>Nothing here right now.</h3><p>Clear space feels good. Add a request when you're ready.</p><button @click="openNew">Add a request</button></div>
        <div v-for="t in shown" :key="t.id" class="task-row" @click="openEdit(t)"><div class="task-name"><button class="check-button" :class="{checked:t.status==='Done'}" @click.stop="toggle(t)" :aria-label="t.status==='Done'?'Mark as not done':'Mark as done'"><Check v-if="t.status==='Done'" :size="13"/></button><div><strong :class="{finished:t.status==='Done'}">{{t.title}}</strong><small>{{t.tag || 'Request'}} <span>·</span> {{t.description || 'No notes yet'}} <template v-if="t.steps?.length"> · {{t.steps.filter(s=>s.done).length}}/{{t.steps.length}} steps</template></small></div></div><div class="client-cell"><div class="client-avatar">{{t.client.charAt(0).toUpperCase()}}</div><div><strong>{{t.client}}</strong><small>{{t.agency}}</small></div></div><div><span class="status" :class="t.status.toLowerCase().replace(' ','-')"><i></i>{{t.status}}</span></div><div><span class="priority"><i :class="t.priority.toLowerCase()"></i>{{t.priority}}</span></div><div class="due">{{dateLabel(t.date)}}</div><button class="row-more" aria-label="Edit request" @click.stop="openEdit(t)"><MoreHorizontal :size="19"/></button></div>
      </div>
      <div class="footer"><span>Made for the work in between ✳</span><span>One thing at a time. You've got this.</span></div>
    </div>
  </main>
  <div v-if="showModal" class="modal-backdrop" @click.self="showModal=false"><form class="modal" @submit.prevent="save"><div class="modal-top"><div><div class="eyebrow muted">{{editing ? 'THE DETAILS' : 'CAPTURE THE DETAILS'}}</div><h2>{{editing ? 'Edit request' : 'New request'}}</h2><p>Keep everything you need in one place.</p></div><button type="button" class="icon-button" @click="showModal=false" aria-label="Close"><X :size="20"/></button></div><label>Request title <input v-model="form.title" required placeholder="What needs to be done?"></label><label>Notes <textarea v-model="form.description" rows="3" placeholder="Add context, feedback, or anything worth remembering..."></textarea></label><div class="form-grid"><label>Client <input v-model="form.client" required placeholder="e.g. Aperture"></label><label>Agency <input v-model="form.agency" required placeholder="e.g. Northstar Studio"></label><label>Status <select v-model="form.status"><option>Inbox</option><option>In progress</option><option>Waiting</option><option>Done</option></select></label><label>Priority <select v-model="form.priority"><option>Low</option><option>Medium</option><option>High</option></select></label><label>Due date <input v-model="form.date" type="date"></label><label>Type <input v-model="form.tag" placeholder="e.g. Feedback"></label></div><div class="steps-section"><div class="steps-heading"><div><strong>Checklist</strong><small>Break the request into smaller steps.</small></div><span>{{(form.steps || []).filter(s=>s.done).length}} / {{(form.steps || []).length}}</span></div><div v-for="(step,index) in (form.steps || [])" :key="step.id" class="step-row"><input type="checkbox" v-model="step.done" :aria-label="`Complete ${step.text}`"><span :class="{finished:step.done}">{{step.text}}</span><button type="button" @click="form.steps.splice(index,1)" :aria-label="`Remove ${step.text}`"><X :size="15"/></button></div><div class="step-add"><input v-model="newStep" placeholder="Add a step..." @keydown.enter.prevent="addStep"><button type="button" @click="addStep">Add</button></div></div><div class="modal-actions"><button v-if="editing" type="button" class="delete" @click="remove"><Trash2 :size="16"/> Delete</button><div class="spacer"></div><button type="button" class="secondary" @click="showModal=false">Cancel</button><button class="primary" type="submit">{{editing ? 'Save changes' : 'Add request'}}</button></div></form></div>
</div>
</template>
