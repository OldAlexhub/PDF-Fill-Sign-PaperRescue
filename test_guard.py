import unittest
from deploy import guard, BASE
class Guard(unittest.TestCase):
    def test_reject(self):
        sha='0'*64
        for v,p,c,h in [('productionRelease',BASE,'avd',sha),('demoAdsRelease',BASE+'.demo','usb',sha),('demoAdsDebug',BASE+'.demo','usb',sha),('noAdsDebug',BASE,'avd',sha),('noAdsRelease',BASE+'.qa','unknown',sha),('noAdsDebug',BASE+'.qa','usb','1'*64)]:
            with self.assertRaises(SystemExit):guard(v,p,c,h,sha)
    def test_positive(self):
        for c in ('usb','avd'):guard('noAdsRelease',BASE+'.qa',c,'a'*64,'a'*64)
