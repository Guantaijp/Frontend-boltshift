import { Link } from 'react-router-dom';
import * as Menubar from '@radix-ui/react-menubar';
import bag from '../assets/Shopping bags.svg'
import down from '../assets/chevron-down.svg'
import menu from '../assets/menu-03.svg'
import TopFive from './TopFive';
import { slugify, useStoreCategories } from './browse/storefront';

const Catalog: React.FC = () => {
  const { data: catalogCategories = [] } = useStoreCategories();
  return (
    <>
      <Menubar.Root className="m-0 p-0">
        <Menubar.Menu>
          <Menubar.Trigger className="m-0 p-0">
            <div
              className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative"
            >
              <img src={menu} alt="menu" />
              <div className='sm:hidden xs:hidden'>
              <div
                className="flex justify-start items-center self-stretch flex-grow-0 flex-shrink-0 relative ">
                <div className=" flex justify-start items-start flex-grow-0 flex-shrink-0 relative">
                  <p className="flex-grow-0 flex-shrink-0 text-sm text-left text-black ">Catalog</p>
                </div>
                <img src={down} alt="dropdown" />
              </div>
              </div>
            </div>
          </Menubar.Trigger>
          <Menubar.Portal>
            <Menubar.Content
              className="z-50  min-w-[320px] xs:w-[330px] max-w-[1248px] bg-white rounded-lg pt-[5px] justify-between shadow-[0px_10px_38px_-10px_rgba(22,_23,_24,_0.35),_0px_10px_20px_-15px_rgba(22,_23,_24,_0.2)] [animation-duration:_400ms] [animation-timing-function:_cubic-bezier(0.16,_1,_0.3,_1)] will-change-[transform,opacity]"
              align="start"
              sideOffset={10}
              alignOffset={3}
            >
              <Menubar.Item asChild>
                <Link to="/categories" className="px-4 flex justify-start m-5 w-fit rounded-lg outline-none group data-[highlighted]:bg-brand-50">
                  <img src={bag} alt="" />
                  <p className="p-1 flex-grow-0 flex-shrink-0 text-2xl font-semibold text-center text-black group-hover:text-brand-700">Browse Our Catalog</p>
                  <div className='p-1.5 transition-transform group-hover:translate-x-1'>
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <path d="M14.7071 5.29289C14.3166 4.90237 13.6834 4.90237 13.2929 5.29289C12.9024 5.68342 12.9024 6.31658 13.2929 6.70711L17.5858 11H4C3.44772 11 3 11.4477 3 12C3 12.5523 3.44772 13 4 13H17.5858L13.2929 17.2929C12.9024 17.6834 12.9024 18.3166 13.2929 18.7071C13.6834 19.0976 14.3166 19.0976 14.7071 18.7071L20.7071 12.7071C21.0976 12.3166 21.0976 11.6834 20.7071 11.2929L14.7071 5.29289Z" fill="currentColor"/>
                  </svg>
                  </div>
                </Link>
              </Menubar.Item>
              <div className="mx-4 flex  flex-row xs:flex-col md:flex-wrap justify-between items-start min-w-[220px] max-w-[1248px] ">
                <div className=" items-start grid 2xl:grid-cols-3 xl:grid-cols-3 lg:grid-cols-2 sm:grid-cols-1 mb-12 ">
                  {catalogCategories.map((category) => (
                    <div key={category.slug}
                         className="px-5  flex flex-col justify-start items-start flex-grow-0 flex-shrink-0">
                      <Menubar.Item asChild>
                        <Link
                          to={`/category/${category.slug}`}
                          className="flex justify-start items-center flex-grow-0 flex-shrink-0 gap-1 pr-2 py-2 rounded-lg outline-none group"
                        >
                          <div className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative gap-2.5">
                            <div className="flex-grow-0 flex-shrink-0 w-8 h-8 relative overflow-hidden">
                              {category.icon && <img src={category.icon} className="w-8 h-8 absolute left-[-0.52px] top-[-0.52px] object-contain" alt="" />}
                            </div>
                          </div>
                          <div className="flex justify-start items-center flex-grow h-6 relative gap-1">
                            <p className="flex-grow  text-base font-medium text-left text-[#0c111d] group-hover:text-brand-700 group-data-[highlighted]:text-brand-700">
                              {category.name}
                            </p>
                          </div>
                        </Link>
                      </Menubar.Item>
                      <div className="flex flex-col justify-start items-start flex-grow-0 flex-shrink-0">
                        <div className="mb-2 justify-start items-center   py-1 ">
                          {category.subcategories.map((item) => (
                            <Menubar.Item key={item} asChild>
                              <Link
                                to={`/category/${category.slug}?sub=${slugify(item)}`}
                                className="flex justify-start items-center py-1 rounded-lg outline-none text-sm font-medium text-left text-[#475467] hover:bg-brand-50 hover:text-brand-700 data-[highlighted]:bg-brand-50 data-[highlighted]:text-brand-700 select-none"
                              >
                                <span className="flex items-center h-5 px-6 py-2">{item}</span>
                              </Link>
                            </Menubar.Item>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-start items-start flex-grow-0 flex-shrink-0">
                  <TopFive />
                </div>
              </div>
            </Menubar.Content>
          </Menubar.Portal>
        </Menubar.Menu>
      </Menubar.Root>
    </>

  )
}

export default Catalog
