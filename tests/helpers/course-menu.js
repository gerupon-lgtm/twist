/** Courses outside the stage route wait behind "ほかのコース"; bring the card into view before using it. */
export async function revealCourse(page,id){
  const card=page.locator(`#start-flow-course-cards [data-course-id="${id}"]`);
  if(!await card.isVisible())await page.locator('#start-flow-others-toggle').click();
  return card;
}
export async function chooseCourse(page,id){const card=await revealCourse(page,id);await card.click();return card;}
