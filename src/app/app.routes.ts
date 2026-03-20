import { Routes } from '@angular/router';
import { NewBillComponent } from './components/new-bil/new-bil';
import { SalesHistoryComponent } from './components/sales-history/sales-history';

export const routes: Routes = [
  { path: '', redirectTo: '/history', pathMatch: 'full' },
  { path: 'new-bill', component: NewBillComponent },
  { path: 'history', component: SalesHistoryComponent }
];
