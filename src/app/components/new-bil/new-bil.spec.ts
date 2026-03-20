import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewBil } from './new-bil';

describe('NewBil', () => {
  let component: NewBil;
  let fixture: ComponentFixture<NewBil>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewBil],
    }).compileComponents();

    fixture = TestBed.createComponent(NewBil);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
