"""Run serial, AVD-only tests and leave optimized QA in the signed example."""
from qa.capture import capture,open_school
from qa.drive import *
from qa.metrics import measure
from qa.reuse import review
from qa.verify import check
def run_suite():
    confirm()
    gradle(':app:assembleNoAdsDebugAndroidTest',':app:testNoAdsDebugUnitTest',':app:lintNoAdsDebug',':app:lintProductionRelease')
    deploy('noAdsDebug',EM)
    test(True)
    check()
    print(run('node','qa/benchmark.cjs').encode('ascii','replace').decode(),flush=True)
    deploy('noAdsRelease',EM)
    review()
    home()
    open_school()
    # Show the two-page example first in Recents.
    tap(503,350)
    tap(79,350)
    measure()
    capture()
    print('QA workflow passed')
if __name__=='__main__':run_suite()
