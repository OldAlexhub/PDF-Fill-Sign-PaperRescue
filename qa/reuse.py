"""Check the visible second-child review on the disposable school example."""
from qa.drive import *
def review():
    home()
    click('Templates')
    click('Field trip permission')
    click('Noah Ellis')
    click('Taylor Ellis')
    click('Review suggestions (1)')
    values=set()
    for i in range(4):
        values.update(t for t,b,pkg,r in tree() if pkg==QA)
        if 'Taylor Ellis' in values:break
        swipe(530,1830,530,780)
    need('Noah Ellis' in values and 'Taylor Ellis' in values,'Missing selected profiles')
    need(not {'Maya Ellis','Grade 4','Jordan Lee'}.intersection(values),'Cross-recipient values')
    print('Second-child and shared guardian review passed')
if __name__=='__main__':review()
