import {lazy,Suspense,useEffect,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Link,Navigate,Route,Routes,useLocation} from 'react-router-dom'
import {QueryClient,QueryClientProvider} from '@tanstack/react-query'
import {Toaster} from 'sonner'
import {useSession,WorkspaceProvider,useWorkspace} from './workspace'
import {Layout,useTheme} from '../components/layout'
import {Page} from '../components/ui'
import {BrandLoading} from '../components/brand'
import {Auth} from '../features/auth/auth'
import {PublicHome} from '../features/dashboard/public-home'
import {InternTaskManager} from '../features/management/intern-tasks'
import {Products} from '../features/products/products'
import {Detail} from '../features/products/detail'
import {Archives} from '../features/archives/archives'
import {QualityControl} from '../features/quality-control/qc'
import {Accounts,ActivityLog,CompanyInfo,Profile,Reports} from '../features/management/management'
import '../styles/app.css'
const Dashboard=lazy(()=>import('../features/dashboard/dashboard').then(module=>({default:module.Dashboard})))
const cache=new QueryClient({defaultOptions:{queries:{staleTime:30_000,retry:1,refetchOnWindowFocus:true}}})
function Missing({denied=false}:{denied?:boolean}){return <Page title={denied?'Akses ditolak':'Halaman tidak ditemukan'} description={denied?'Peran Anda di workspace aktif tidak memiliki akses ke halaman ini.':undefined}><Link className="button" to="/">Kembali ke Overview</Link></Page>}
function Guard({admin=false,children}:{admin?:boolean;children:ReactNode}){const {role}=useWorkspace();return role==='admin'||(!admin&&role==='manager')?children:<Missing denied/>}
function WorkspaceRoutes({theme}:{theme:ReturnType<typeof useTheme>}){
 const {company}=useWorkspace()
 return <Layout key={company.id} {...theme}><Suspense fallback={<div className="page"><BrandLoading label="Memuat halaman"/></div>}><Routes>
 <Route index element={<Dashboard/>}/><Route path="products" element={<Products/>}/><Route path="products/:id" element={<Detail/>}/><Route path="categories" element={<Navigate to="/products" replace/>}/>
 <Route path="images" element={<Archives key="images" kind="images"/>}/><Route path="uploads" element={<Archives key="uploads" kind="uploads"/>}/><Route path="qc" element={<QualityControl/>}/>
 <Route path="accounts" element={<Guard admin><Accounts/></Guard>}/><Route path="intern-tasks" element={<Guard admin><InternTaskManager/></Guard>}/><Route path="company" element={<CompanyInfo/>}/><Route path="reports" element={<Guard><Reports/></Guard>}/><Route path="activity" element={<Guard><ActivityLog/></Guard>}/>
 <Route path="profile" element={<Profile/>}/><Route path="settings" element={<Page title="Settings" description="Preferensi tampilan untuk perangkat ini."><article className="panel split"><strong>Tema tampilan</strong><button onClick={theme.toggle}>{theme.dark?'Gunakan tema terang':'Gunakan tema gelap'}</button></article></Page>}/><Route path="unauthorized" element={<Missing denied/>}/><Route path="*" element={<Missing/>}/>
 </Routes></Suspense></Layout>
}
function App(){
 const {session,loading,recovery,finishRecovery}=useSession()
 const theme=useTheme()
 const location=useLocation()
 const userId=session?.user.id
 useEffect(()=>{if(!userId)cache.clear()},[userId])
 if(loading)return <div className="standalone"><BrandLoading label="Memuat sesi"/></div>
 if(location.pathname==='/reset-password')return <Auth key="reset" mode="reset" recovery={recovery} complete={finishRecovery}/>
 if(recovery)return <Navigate to="/reset-password" replace/>
 if(location.pathname==='/forgot-password')return <Auth key="forgot" mode="forgot"/>
 if(!session){
  if(location.pathname==='/')return <PublicHome/>
  return location.pathname==='/login'?<Auth key="login"/>:<Navigate to="/login" state={{from:location.pathname+location.search}} replace/>
 }
 if(location.pathname==='/login'){const target=location.state?.from;return <Navigate to={typeof target==='string'&&target.startsWith('/')&&!target.startsWith('//')&&!target.includes('\\')?target:'/'} replace/>}
 return <WorkspaceProvider key={session.user.id} session={session}><WorkspaceRoutes theme={theme}/></WorkspaceProvider>
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={cache}><BrowserRouter><App/><Toaster position="bottom-right" richColors/></BrowserRouter></QueryClientProvider>)

